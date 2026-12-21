"""Build a scoped source archive from the verified production archive, outside Git."""
import hashlib
import os
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
private = Path(os.environ["LSD_014_PRIVATE_DIR"]).resolve()
if private == root or root in private.parents:
    raise SystemExit("Private directory must be outside the repository")
source = private / "current-source.zip"
if hashlib.sha256(source.read_bytes()).hexdigest() != "217cddbb3beb0afc7a7774546bff871d105a2a82c096d1b4e532c4d07a5bcc64":
    raise SystemExit("Unexpected production source hash")
normalize = lambda b: b.replace(b"\r\n", b"\n")
baseline = subprocess.check_output(["git", "show", "62d8ac8771cbdce564c8c1f4478e4b1e1a07b0e1:functions/src/company-entry.js"], cwd=root)
candidate = private / "rc006-source.zip"
with zipfile.ZipFile(source) as original:
    if normalize(original.read("src/company-entry.js")) != normalize(baseline):
        raise SystemExit("Deployed entry differs from reviewed baseline")
    if "src/service-auth-check.js" in original.namelist():
        raise SystemExit("Unexpected existing check")
    with zipfile.ZipFile(candidate, "w") as out:
        for item in original.infolist():
            data = original.read(item.filename)
            if item.filename == "src/company-entry.js":
                data = (root / "functions/src/company-entry.js").read_bytes()
            out.writestr(item, data)
        out.writestr("src/service-auth-check.js", (root / "functions/src/service-auth-check.js").read_bytes(),
                     compress_type=zipfile.ZIP_DEFLATED)
digest = hashlib.sha256(candidate.read_bytes()).hexdigest()
(private / "rc006-source-sha.txt").write_text(digest, encoding="utf8")
print("Scoped archive SHA-256:", digest)
