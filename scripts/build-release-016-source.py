"""Build a source-only candidate from the privately captured, verified live archive."""
import hashlib
import os
from pathlib import Path
import subprocess
import zipfile

root = Path(__file__).resolve().parents[1]
private = Path(os.environ['LSD_016_PRIVATE_DIR']).resolve()
if private == root or root in private.parents:
    raise SystemExit('Private archive must be outside the repository')
baseline = private / 'baseline.zip'
digest = lambda b: hashlib.sha256(b).hexdigest()
if digest(baseline.read_bytes()) != '9b4648a49f8de8780c7340ce491e0d49dc57203033731d9ebf75277f8a3e36f9':
    raise SystemExit('Unexpected baseline')
changed = ['src/purchase-links.js', 'src/purchase-restore.js', 'src/reviewer-access.js', 'src/rta-purchase-catalog.js']
with zipfile.ZipFile(baseline) as source, zipfile.ZipFile(private / 'candidate.zip', 'w', zipfile.ZIP_DEFLATED) as target:
    for name in changed[:-1]:
        expected = subprocess.check_output(['git', 'show', 'bc750ddfa28f5e9af6b7e3230f4faee668b77abc:functions/' + name], cwd=root)
        normalize = lambda b: b.replace(b'\r\n', b'\n')
        if normalize(source.read(name)) != normalize(expected):
            raise SystemExit('Deployed source differs: ' + name)
    for item in source.infolist():
        data = (root / 'functions' / item.filename).read_bytes() if item.filename in changed else source.read(item.filename)
        target.writestr(item, data)
    for name in changed:
        if name not in source.namelist():
            target.writestr(name, (root / 'functions' / name).read_bytes())
sha = digest((private / 'candidate.zip').read_bytes())
(private / 'candidate.sha256').write_text(sha, encoding='ascii')
print('Candidate SHA-256:', sha)
