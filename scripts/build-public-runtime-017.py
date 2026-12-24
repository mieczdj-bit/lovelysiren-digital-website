"""Build a one-file function source change from the exact protected live archive."""
import hashlib
import os
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parents[1]
private = Path(os.environ["LSD_017_PRIVATE_DIR"]).resolve()
if root == private or root in private.parents:
    raise SystemExit("Protected runtime directory must remain outside the repository")
baseline = private / "current-before-public.zip"
if not baseline.is_file():
    raise SystemExit("Fresh live function archive is required")
changed = "src/release-configuration.js"
branch_file = root / "functions" / changed
with zipfile.ZipFile(baseline) as source:
    names = source.namelist()
    if changed not in names:
        raise SystemExit("Expected runtime validator is missing from the live archive")
    mismatches = []
    for name in names:
        if not name.startswith("src/") or name == changed:
            continue
        candidate = root / "functions" / name
        if candidate.is_file() and source.read(name).replace(b"\r\n", b"\n") != candidate.read_bytes().replace(b"\r\n", b"\n"):
            mismatches.append(name)
    if mismatches:
        raise SystemExit("Function source drift: " + ", ".join(mismatches))
    target = private / "public-enrollment-source.zip"
    with zipfile.ZipFile(target, "w") as output:
        for item in source.infolist():
            data = branch_file.read_bytes() if item.filename == changed else source.read(item.filename)
            output.writestr(item, data)
digest = hashlib.sha256(target.read_bytes()).hexdigest()
(private / "public-enrollment-source.sha256").write_text(digest, encoding="ascii")
print("Release 017 function source SHA-256:", digest)
