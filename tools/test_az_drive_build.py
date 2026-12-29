import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from tools.build_az_drive import supported_toolchain

CLI = Path(__file__).with_name("build_az_drive.py")


class BuildTests(unittest.TestCase):
    def invoke(self, *args):
        process = subprocess.run([sys.executable, str(CLI), *map(str, args)], capture_output=True, text=True)
        return process.returncode, json.loads(process.stdout)

    def test_toolchain_preflight_versions(self):
        self.assertTrue(supported_toolchain("13.3.0", "bfin-elf", "GNU ld (GNU Binutils) 2.42"))
        for bad in ("GNU ld 2.420", "GNU ld 2.43"):
            self.assertFalse(supported_toolchain("13.3.0", "bfin-elf", bad))
        self.assertFalse(supported_toolchain("4.9.4", "bfin-elf", "GNU ld 2.42"))
        self.assertFalse(supported_toolchain("13.3.0", "x86_64-linux-gnu", "GNU ld 2.42"))

    def test_host_only(self):
        code, report = self.invoke("--mode", "host")
        self.assertEqual(code, 0)
        self.assertEqual(report["host_tests"], "pass")
        self.assertEqual(report["cross_build"], "not-run")
        self.assertIsNone(report["artifact"])

    def test_bad_sdk_and_missing_cross_inputs(self):
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / "wrong.tar.gz"
            archive.write_bytes(b"not sdk")
            code, report = self.invoke("--sdk", archive)
            self.assertEqual(code, 2)
            self.assertFalse(report["sdk_verified"])
            self.assertIsNone(report["artifact"])
            output = Path(directory) / "az_drive.knl"
            code, report = self.invoke("--mode", "cross", "--output", output)
            self.assertEqual(code, 2)
            self.assertFalse(output.exists())
            self.assertIsNone(report["artifact"])

    def test_cross_output_name_is_bound_to_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "renamed.knl"
            code, report = self.invoke("--mode", "cross", "--sdk", "missing.tar.gz",
                                      "--toolchain", directory, "--output", output)
            self.assertEqual(code, 2)
            self.assertIn("new az_drive.knl", report["errors"][0])
            self.assertFalse(output.exists())

    def test_host_cannot_output_knl(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "az_drive.knl"
            output.write_bytes(b"sentinel")
            code, report = self.invoke("--output", output)
            self.assertEqual(code, 2)
            self.assertEqual(output.read_bytes(), b"sentinel")
            self.assertIsNone(report["artifact"])


if __name__ == "__main__":
    unittest.main()
