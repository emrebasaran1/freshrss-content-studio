#!/usr/bin/env python3
"""Build two archives using the audited public manifest."""
import hashlib
import json
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

from check_release import EXTENSION, INSTALL, ROOT, check_tree, check_zip


def build():
    files = check_tree()
    version = json.loads((ROOT / EXTENSION / "metadata.json").read_text())["version"]
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    sums = []
    for name, paths in ((f"content-studio-{version}.zip", INSTALL), (f"content-studio-source-{version}.zip", files)):
        path = dist / name
        with ZipFile(path, "w", ZIP_DEFLATED) as archive:
            for member in sorted(paths):
                info = ZipInfo(member)
                info.create_system = 3
                info.external_attr = 0o100644 << 16
                archive.writestr(info, (ROOT / member).read_bytes(), compress_type=ZIP_DEFLATED)
        check_zip(path, paths)
        sums.append(hashlib.sha256(path.read_bytes()).hexdigest() + "  " + name)
    (dist / "SHA256SUMS").write_text("\n".join(sums) + "\n")
    print("\n".join(sums))


if __name__ == "__main__":
    build()
