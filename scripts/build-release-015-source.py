"""Build the scoped source update from the protected, verified production archive."""
import hashlib
import os
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
private = Path(os.environ["LSD_015_PRIVATE_DIR"]).resolve()
if private == root or root in private.parents:
    raise SystemExit("Private directory must be outside the repository")
source = private / "baseline-source.zip"
if hashlib.sha256(source.read_bytes()).hexdigest() != "2cb7a970aa6694f038dddd4a71fe77b28139f307d44a41e96a49dbc133eb8971":
    raise SystemExit("Unexpected source baseline")
baseline = subprocess.check_output(["git", "show", "d92cbe6:functions/src/company-entry.js"], cwd=root)
normalize = lambda b: b.replace(b"\r\n", b"\n")
repair = "--repair" in __import__("sys").argv
outpath = private / ("release015-repair-source.zip" if repair else "release015-source.zip")
with zipfile.ZipFile(source) as original:
    if normalize(original.read("src/company-entry.js")) != normalize(baseline):
        raise SystemExit("Entry baseline mismatch")
    with zipfile.ZipFile(outpath, "w") as out:
        for item in original.infolist():
            data = (root / "functions/src/company-entry.js").read_bytes() if item.filename == "src/company-entry.js" else original.read(item.filename)
            out.writestr(item, data)
digest = hashlib.sha256(outpath.read_bytes()).hexdigest()
(private / ("release015-repair-sha.txt" if repair else "release015-source-sha.txt")).write_text(digest, encoding="utf8")
print("Scoped source SHA-256:", digest)
