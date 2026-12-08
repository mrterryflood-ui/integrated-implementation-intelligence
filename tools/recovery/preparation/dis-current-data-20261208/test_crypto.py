import importlib.util
from pathlib import Path
import secrets
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location("worker", Path(__file__).with_name("worker.py"))
worker = importlib.util.module_from_spec(spec)
spec.loader.exec_module(worker)


class CryptoSafetyTests(unittest.TestCase):
    def test_roundtrip_and_independent_nonce(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            data = root / "source"
            data.write_bytes(secrets.token_bytes(2 * 1024 * 1024 + 17))
            key = secrets.token_bytes(32)
            for n in (1, 2):
                worker.encrypt_file(data, root / f"e{n}", key, {"synthetic": True})
            self.assertNotEqual((root / "e1").read_bytes(), (root / "e2").read_bytes())
            worker.decrypt_file(root / "e1", root / "restored", key)
            self.assertEqual(worker.digest(data), worker.digest(root / "restored"))

    def test_tamper_fails_and_removes_partial_plaintext(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            data = root / "source"
            data.write_bytes(b"synthetic record" * 500)
            key = secrets.token_bytes(32)
            worker.encrypt_file(data, root / "encrypted", key, {})
            value = bytearray((root / "encrypted").read_bytes())
            value[-20] ^= 1
            (root / "encrypted").write_bytes(value)
            with self.assertRaises(Exception):
                worker.decrypt_file(root / "encrypted", root / "partial", key)
            self.assertFalse((root / "partial").exists())

    def test_preexisting_destination_is_preserved(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            data = root / "source"
            data.write_bytes(b"new synthetic record")
            existing = root / "existing"
            existing.write_bytes(b"preserve me")
            key = secrets.token_bytes(32)
            worker.encrypt_file(data, root / "encrypted", key, {})
            with self.assertRaises(FileExistsError):
                worker.decrypt_file(root / "encrypted", existing, key)
            self.assertEqual(existing.read_bytes(), b"preserve me")

    def test_wrong_key_refuses_without_output(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            data = root / "source"
            data.write_bytes(b"synthetic record")
            worker.encrypt_file(data, root / "encrypted", secrets.token_bytes(32), {})
            with self.assertRaises(worker.RecoveryHold):
                worker.decrypt_file(root / "encrypted", root / "output", secrets.token_bytes(32))
            self.assertFalse((root / "output").exists())


class SourceTlsTests(unittest.TestCase):
    source_host = "ep-synthetic-recovery.us-east-1.aws.neon.tech"

    def test_preflight_refuses_missing_ca_before_io(self):
        with tempfile.TemporaryDirectory() as name:
            with patch.object(worker, "SOURCE_CA_BUNDLE", Path(name) / "missing.crt"), \
                    patch.dict(worker.os.environ, {"DIS_RECOVERY_PHASE": "preflight"}), \
                    patch.object(worker, "key_bytes") as key_read, \
                    patch.object(worker, "storage") as storage:
                with self.assertRaisesRegex(worker.RecoveryHold, "SOURCE_CA_BUNDLE_UNAVAILABLE"):
                    worker.main()
                key_read.assert_not_called()
                storage.assert_not_called()

    def test_source_uses_verify_full_with_explicit_ca(self):
        with tempfile.TemporaryDirectory() as name:
            bundle = Path(name) / "synthetic-ca.crt"
            bundle.write_text("synthetic trust-store fixture; no TLS handshake")
            connect = Mock()
            with patch.object(worker, "SOURCE_CA_BUNDLE", bundle), \
                    patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}), \
                    patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
                worker.db_connect(f"postgresql://synthetic_user@{self.source_host}/neondb", source=True)
            self.assertEqual(connect.call_args.kwargs["sslmode"], "verify-full")
            self.assertEqual(connect.call_args.kwargs["sslrootcert"], str(bundle))

    def test_native_tools_override_inherited_ca_path(self):
        with tempfile.TemporaryDirectory() as name:
            work = Path(name)
            bundle = work / "synthetic-ca.crt"
            bundle.write_text("synthetic trust-store fixture; no TLS handshake")
            with patch.object(worker, "SOURCE_CA_BUNDLE", bundle), \
                    patch.dict(worker.os.environ, {"PGSSLROOTCERT": "/unapproved/root.crt"}):
                env = worker.native_env(f"postgresql://synthetic_user@{self.source_host}/neondb", work)
            self.assertEqual(env["PGSSLMODE"], "verify-full")
            self.assertEqual(env["PGSSLROOTCERT"], str(bundle))

    def test_destination_keeps_existing_tls_scope(self):
        connect = Mock()
        with patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            worker.db_connect("postgresql://synthetic_user@postgres.railway.internal/railway")
        self.assertEqual(connect.call_args.kwargs["sslmode"], "require")
        self.assertNotIn("sslrootcert", connect.call_args.kwargs)


if __name__ == "__main__":
    unittest.main()
