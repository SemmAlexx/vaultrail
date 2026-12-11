"""Install checksum-pinned upstream tools only under this project's ignored directory."""

import hashlib
import platform
import tarfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLATFORMS = {
    ("Darwin", "arm64"): (
        "darwin_arm64",
        "c9b7a341c64bc707d61b020f22370060640a904c6e84324881b3f9fb434b9f88",
        "solc-macos",
        "6e432580d973cae74c869ef4f737529e73fec5b200dce3c08d5e76c4a6b19159",
    ),
    ("Linux", "x86_64"): (
        "linux_amd64",
        "577ba5548f74748c7e75bd324a98084b8812b1a34001b5c9527c832975ad06bc",
        "solc-static-linux",
        "fa8ac9a32d301ad023a36ee5a29f8e291fe3200c60244e43c142539e82a617f4",
    ),
}


def download(url, sha, path):
    if path.exists() and hashlib.sha256(path.read_bytes()).hexdigest() == sha:
        return
    tmp = path.with_suffix(".download")
    urllib.request.urlretrieve(url, tmp)
    if hashlib.sha256(tmp.read_bytes()).hexdigest() != sha:
        tmp.unlink()
        raise RuntimeError("Official archive checksum mismatch.")
    tmp.replace(path)


def main():
    key = (platform.system(), platform.machine())
    if key not in PLATFORMS:
        raise SystemExit("This bootstrap supports Apple Silicon macOS and Linux x64.")
    system, sha, solc, solcsha = PLATFORMS[key]
    art = ROOT / ".artifacts"
    art.mkdir(mode=0o700, exist_ok=True)
    art.chmod(0o700)
    tools = art / "bin"
    tools.mkdir(exist_ok=True)
    archive = art / "foundry.tar.gz"
    download(
        f"https://github.com/foundry-rs/foundry/releases/download/v1.10.1/foundry_v1.10.1_{system}.tar.gz",
        sha,
        archive,
    )
    if not (tools / "forge").exists():
        with tarfile.open(archive) as tar:
            tar.extractall(tools, filter="data")
    download(
        f"https://github.com/argotorg/solidity/releases/download/v0.8.35/{solc}",
        solcsha,
        tools / "solc",
    )
    (tools / "solc").chmod(0o755)
    print("Official Foundry 1.10.1 and Solidity 0.8.35 verified under .artifacts/bin.")


if __name__ == "__main__":
    main()
