import importlib.util
import json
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
                worker.db_connect(f"postgresql://synthetic_user:fixture@{self.source_host}/neondb", source=True)
            self.assertEqual(connect.call_args.kwargs["sslmode"], "verify-full")
            self.assertEqual(connect.call_args.kwargs["sslrootcert"], str(bundle))

    def test_native_tools_override_inherited_ca_path(self):
        with tempfile.TemporaryDirectory() as name:
            work = Path(name)
            bundle = work / "synthetic-ca.crt"
            bundle.write_text("synthetic trust-store fixture; no TLS handshake")
            with patch.object(worker, "SOURCE_CA_BUNDLE", bundle), \
                    patch.dict(worker.os.environ, {"PGSSLROOTCERT": "/unapproved/root.crt",
                                                  "DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}):
                env = worker.native_env(f"postgresql://synthetic_user:fixture@{self.source_host}/neondb", work)
            self.assertEqual(env["PGSSLMODE"], "verify-full")
            self.assertEqual(env["PGSSLROOTCERT"], str(bundle))

    def test_destination_keeps_existing_tls_scope(self):
        connect = Mock()
        with patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            worker.db_connect("postgresql://synthetic_user:fixture@postgres.railway.internal/railway")
        self.assertEqual(connect.call_args.kwargs["sslmode"], "require")
        self.assertNotIn("sslrootcert", connect.call_args.kwargs)


class ConnectionBoundaryTests(unittest.TestCase):
    source_host = "ep-synthetic-recovery.us-east-1.aws.neon.tech"

    def test_query_connection_overrides_refused_before_connect(self):
        connect = Mock()
        with patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}), \
                patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            for query in ("host=outside.example", "hostaddr=192.0.2.1", "dbname=other",
                          "service=other", "options=-csearch_path%3Dother",
                          "%68ost=outside.example", "user=other", "passfile=/tmp/other"):
                with self.subTest(query=query), self.assertRaises(worker.RecoveryHold):
                    worker.db_connect(f"postgresql://synthetic_user:fixture@{self.source_host}/neondb?{query}", source=True)
            connect.assert_not_called()

    def test_destination_query_host_override_refused_before_connect(self):
        connect = Mock()
        with patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            with self.assertRaises(worker.RecoveryHold):
                worker.db_connect("postgresql://synthetic_user:fixture@postgres.railway.internal/railway?host=outside.example")
        connect.assert_not_called()

    def test_native_and_psycopg_bind_same_fields_without_raw_url(self):
        connect = Mock()
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            bundle = root / "ca.crt"
            bundle.write_text("synthetic trust fixture")
            url = f"postgresql://synthetic_user:fixture%3Apass@{self.source_host}:5432/neondb?sslmode=require&channel_binding=require"
            with patch.object(worker, "SOURCE_CA_BUNDLE", bundle), \
                    patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}), \
                    patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
                worker.db_connect(url, source=True)
                env = worker.native_env(url, root)
            self.assertEqual(connect.call_args.args, ())
            self.assertEqual(connect.call_args.kwargs["host"], env["PGHOST"])
            self.assertEqual(str(connect.call_args.kwargs["port"]), env["PGPORT"])
            self.assertEqual(connect.call_args.kwargs["dbname"], env["PGDATABASE"])
            self.assertEqual(connect.call_args.kwargs["user"], env["PGUSER"])
            self.assertEqual(connect.call_args.kwargs["sslmode"], env["PGSSLMODE"])
            self.assertEqual(connect.call_args.kwargs["channel_binding"], env["PGCHANNELBINDING"])
            self.assertNotIn("PGPASSWORD", env)
            self.assertEqual((root / "source.pgpass").stat().st_mode & 0o777, 0o600)
            self.assertIn(r"fixture\:pass", (root / "source.pgpass").read_text())

    def test_inherited_libpq_redirect_refused_before_connect(self):
        connect = Mock()
        with patch.dict(worker.os.environ, {"PGHOSTADDR": "192.0.2.1"}), \
                patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            with self.assertRaisesRegex(worker.RecoveryHold, "INHERITED_LIBPQ_CONFIGURATION"):
                worker.db_connect("postgresql://synthetic_user:fixture@postgres.railway.internal/railway")
        connect.assert_not_called()

    def test_native_child_receives_no_unrelated_secrets_or_libpq_overrides(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            bundle = root / "ca.crt"
            bundle.write_text("synthetic trust fixture")
            inherited = {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host,
                         "DIS_RECOVERY_ARCHIVE_KEY": "synthetic-fixture-only",
                         "DIS_RECOVERY_S3_SECRET_ACCESS_KEY": "synthetic-fixture-only",
                         "PGHOSTADDR": "192.0.2.1", "PGSERVICE": "unapproved",
                         "PGSERVICEFILE": "/tmp/unapproved", "PGOPTIONS": "-c role=other",
                         "LD_PRELOAD": "/tmp/unapproved.so"}
            with patch.object(worker, "SOURCE_CA_BUNDLE", bundle), patch.dict(worker.os.environ, inherited, clear=True):
                env = worker.native_env(f"postgresql://synthetic_user:fixture@{self.source_host}/neondb", root)
            for field in inherited:
                with self.subTest(field=field):
                    self.assertFalse(field in env, "Child inherited forbidden field: " + field)

    def test_password_newline_refused_without_passfile(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            with patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}):
                with self.assertRaises(worker.RecoveryHold):
                    worker.native_env(f"postgresql://synthetic_user:fixture%0Asecond@{self.source_host}/neondb", root)
            self.assertFalse((root / "source.pgpass").exists())

    def test_existing_passfile_is_not_overwritten(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            existing = root / "source.pgpass"
            existing.write_text("preserve synthetic fixture")
            with patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": self.source_host}):
                with self.assertRaises(FileExistsError):
                    worker.native_env(f"postgresql://synthetic_user:fixture@{self.source_host}/neondb", root)
            self.assertEqual(existing.read_text(), "preserve synthetic fixture")

    def test_original_pooled_other_database_and_duplicate_tls_refused(self):
        connect = Mock()
        with patch.dict("sys.modules", {"psycopg": SimpleNamespace(connect=connect)}):
            for host, suffix in ((worker.ORIGINAL_HOST, "neondb"),
                                 ("ep-synthetic-pooler.us-east-1.aws.neon.tech", "neondb"),
                                 (self.source_host, "other"),
                                 (self.source_host, "neondb?sslmode=require&sslmode=disable"),
                                 (self.source_host, "neondb#fragment")):
                with patch.dict(worker.os.environ, {"DIS_RECOVERY_SOURCE_EXPECTED_HOST": host}):
                    with self.subTest(host=host, suffix=suffix), self.assertRaises(worker.RecoveryHold):
                        worker.db_connect(f"postgresql://synthetic_user:fixture@{host}/{suffix}", source=True)
            connect.assert_not_called()


class ArchiveMetadataTests(unittest.TestCase):
    def test_provenance_values_stay_out_of_plaintext_header(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            data = root / "data"
            data.write_bytes(b"synthetic payload")
            key = secrets.token_bytes(32)
            context = {"nested": {"private": "synthetic-private-value-not-for-header"}}
            worker.encrypt_file(data, root / "encrypted", key, context)
            encoded = (root / "encrypted").read_bytes()
            length = int.from_bytes(encoded[8:12], "big")
            header = json.loads(encoded[12:12 + length])
            self.assertNotIn("context", header)
            self.assertNotIn(b"synthetic-private-value-not-for-header", encoded[:12 + length])
            self.assertEqual(header["contextSha256"], worker.context_digest(context))
            self.assertEqual(worker.decrypt_file(root / "encrypted", root / "out", key)["contextSha256"], header["contextSha256"])


if __name__ == "__main__":
    unittest.main()
