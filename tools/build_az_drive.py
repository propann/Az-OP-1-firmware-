#!/usr/bin/env python3
"""Build original AZ Drive effect in a private local scratch directory."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / "plugins/az-drive"
SDK_SHA = "325cf5e1e14277d631a9280667f8952a9ac50f229cab70e3780f6f27e4d84725"
SDK_REF = "72cbf4b81df0bc92f7226392599f63ab73b6691f"
SDK_PREFIX = "hundekraft-3.3.3-source/ext/kennel/"
FILES = ("az_drive.c", "az_drive.h", "test_az_drive.c", "hundekraft_fx.c", "plugin.json")


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def run(argv, cwd, env=None, timeout=120):
    result = subprocess.run([str(x) for x in argv], cwd=cwd, env=env, capture_output=True,
                            text=True, timeout=timeout, check=False)
    if result.returncode:
        raise RuntimeError(f"command failed {result.returncode}: {result.stderr[-4000:]}")
    return result.stdout.strip()


def extract_sdk(archive, dest):
    if archive.stat().st_size > 32 * 1024 * 1024 or sha(archive) != SDK_SHA:
        raise ValueError("SDK archive SHA-256 mismatch; exact stable 3.3.3 required")
    total = 0
    with tarfile.open(archive, "r:gz") as bundle:
        for member in bundle:
            if not member.name.startswith(SDK_PREFIX):
                continue
            relative = member.name[len(SDK_PREFIX):]
            path = PurePosixPath(relative)
            # Only known source/code inputs, never proprietary binary, firmware or sample files.
            allowed = (relative.startswith("synth_sdk/") and path.suffix == ".h") or (
                relative in ("synth_sdk/kennel/kn_exports.c", "tools/kennel/pack.py",
                             "tools/kennel/reloc.py", "tools/kennel/merge.ld"))
            if not allowed:
                continue
            if not member.isfile() or path.is_absolute() or any(p in ("..", ".", "") for p in path.parts) or "\\" in relative:
                raise ValueError("unexpected SDK source member")
            total += member.size
            if total > 32 * 1024 * 1024:
                raise ValueError("SDK source selection exceeds limit")
            target = dest.joinpath(*path.parts)
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.extractfile(member) as src, target.open("xb") as out:
                shutil.copyfileobj(src, out)
    for required in ("synth_sdk/op1_plugin.h","synth_sdk/kennel/kn_exports.c","tools/kennel/pack.py","tools/kennel/reloc.py","tools/kennel/merge.ld"):
        if not (dest / required).is_file():
            raise ValueError("required SDK source absent: " + required)


def supported_toolchain(gcc_version, target, ld_version):
    return gcc_version == "13.3.0" and target == "bfin-elf" and bool(re.search(r"\b2\.42\b", ld_version))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mode", choices=("host", "cross"), default="host")
    parser.add_argument("--sdk", type=Path, help="Local exact stable 3.3.3 source archive")
    parser.add_argument("--toolchain", type=Path, help="Trusted local toolchain root (bfin-gcc/bin, bfin/bin)")
    parser.add_argument("--output", type=Path, help="New explicit .knl destination for cross mode only")
    parser.add_argument("--sanitize", action="store_true", help="Host ASan/UBSan, leak check disabled")
    args = parser.parse_args()
    report = {"schema": 1, "kind": "az-plugin-build-report", "plugin": "az_drive", "mode": args.mode,
              "status": "failed", "qualification": "local-build-only", "sdk_sha256_expected": SDK_SHA,
              "sdk_ref": SDK_REF, "sdk_verified": False, "host_tests": "not-run",
              "sdk_syntax": "not-run", "cross_build": "not-run", "artifact": None,
              "sources": {name: sha(PLUGIN / name) for name in FILES}, "errors": []}
    try:
        if args.mode == "host" and args.output:
            raise ValueError("host never produces a .knl")
        if args.mode == "cross" and (not args.sdk or not args.toolchain or not args.output):
            raise ValueError("cross requires local matching --sdk, trusted --toolchain, and explicit new --output .knl")
        output = args.output.resolve() if args.output else None
        if output and (output.name != "az_drive.knl" or args.output.exists() or args.output.is_symlink()):
            raise ValueError("new az_drive.knl output required, never overwrite")
        with tempfile.TemporaryDirectory(prefix="az-drive-") as directory:
            tmp = Path(directory)
            cc = shutil.which("cc")
            if not cc:
                raise ValueError("local host cc unavailable")
            report["host_compiler"] = run([cc, "--version"], tmp).splitlines()[0]
            flags = ["-std=c11","-O2","-Wall","-Wextra","-Werror"]
            env = dict(os.environ)
            if args.sanitize:
                flags += ["-fsanitize=address,undefined","-fno-sanitize-recover=all"]
                env["ASAN_OPTIONS"] = "detect_leaks=0"
            run([cc,*flags,PLUGIN/"az_drive.c",PLUGIN/"test_az_drive.c","-o",tmp/"host-test"],tmp)
            run([tmp/"host-test"],tmp,env)
            report["host_tests"] = "pass"
            report["sanitizers"] = "address,undefined (leak detection disabled)" if args.sanitize else "not-requested"
            if args.sdk:
                sdk = tmp/"sdk"
                extract_sdk(args.sdk, sdk)
                report["sdk_verified"] = True
                # Actual stable header, not a local mock. Native syntax only, never calls mapped firmware addresses.
                run([cc,"-std=c11","-fsyntax-only","-I",sdk/"synth_sdk",PLUGIN/"hundekraft_fx.c"],tmp)
                report["sdk_syntax"] = "pass"
            if args.mode == "cross":
                toolchain = args.toolchain.resolve()
                gcc = toolchain/"bfin-gcc/bin/bfin-elf-gcc"
                ld = toolchain/"bfin/bin/bfin-elf-ld"
                if not gcc.is_file() or not ld.is_file():
                    raise ValueError("trusted local Blackfin GCC/ld missing; no package produced")
                version = run([gcc,"-dumpfullversion"],tmp)
                target = run([gcc,"-dumpmachine"],tmp)
                ld_version = run([ld,"--version"],tmp).splitlines()[0]
                if not supported_toolchain(version, target, ld_version):
                    raise ValueError("expected bfin-elf GCC 13.3.0 / GNU ld 2.42")
                report["cross_toolchain"] = {"gcc": version, "target": target, "ld": ld_version,
                                             "gcc_sha256": sha(gcc), "ld_sha256": sha(ld)}
                package_dir = sdk/"synth_sdk/plugins/az_drive"
                package_dir.mkdir(parents=True)
                for name in FILES:
                    if name != "test_az_drive.c":
                        shutil.copyfile(PLUGIN/name,package_dir/name)
                env = dict(os.environ)
                env.pop("KN_DIAG",None)
                env.pop("KENNEL_TOOLCHAIN",None)
                package = tmp/"az_drive.knl"
                run([sys.executable,sdk/"tools/kennel/pack.py",package_dir,"-o",package,"--toolchain",toolchain],sdk,env)
                if not package.is_file() or package.stat().st_size < 8:
                    raise RuntimeError("SDK packer did not produce an artifact")
                with package.open("rb") as check:
                    if check.read(4) != b"KNPL":
                        raise RuntimeError("SDK packer output not KNPL")
                with package.open("rb") as src, output.open("xb") as dest:
                    shutil.copyfileobj(src,dest)
                report["cross_build"] = "pass"
                report["artifact"] = {"name": output.name, "size": output.stat().st_size, "sha256": sha(output)}
            report["status"] = "pass"
    except (OSError, ValueError, RuntimeError, tarfile.TarError, subprocess.SubprocessError) as err:
        report["errors"].append(str(err))
    print(json.dumps(report,indent=2,ensure_ascii=False))
    return 0 if report["status"] == "pass" else 2


if __name__ == "__main__":
    raise SystemExit(main())
