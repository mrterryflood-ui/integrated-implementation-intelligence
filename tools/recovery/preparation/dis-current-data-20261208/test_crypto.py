import importlib.util
from pathlib import Path
import secrets
import tempfile
import unittest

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


if __name__ == "__main__":
    unittest.main()
