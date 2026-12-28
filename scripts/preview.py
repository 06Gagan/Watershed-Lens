"""Freeze and exercise an offline working copy without creating a Git release."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FILES = ('START-HERE.txt', 'index.html', 'assets/d8.js', 'assets/terrain.js')


def preview():
    subprocess.run(['node', '-e', "require('./scripts/ui.cjs').check()"], cwd=ROOT, check=True)
    parent = ROOT / 'private' / 'previews'
    parent.mkdir(parents=True, exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix='review-', dir=parent))
    base = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=ROOT, text=True).strip()
    archive = out / 'Watershed-Lens-preview.zip'
    files = {name: (ROOT / name).read_bytes() for name in FILES}
    with zipfile.ZipFile(archive, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        for name, data in files.items():
            z.writestr(name, data)
    with zipfile.ZipFile(archive) as z:
        if z.namelist() != list(FILES):
            raise ValueError('Unexpected preview entries')
        z.extractall(out / 'extracted')
    for name, data in files.items():
        if (out / 'extracted' / name).read_bytes() != data:
            raise ValueError('Extraction mismatch: ' + name)
    entry = out / 'extracted' / 'index.html'
    checks = ['tests/a09-browser.cjs', 'tests/replay-browser.cjs', 'tests/workflow.cjs']
    for check in checks:
        subprocess.run(['node', check, str(entry)], cwd=ROOT, check=True)
    if any((ROOT / name).read_bytes() != data for name, data in files.items()):
        raise ValueError('Working files changed during preview checks')
    manifest = {'kind': 'working-copy preview', 'baseCommit': base,
                'archive': archive.name, 'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(),
                'files': {k: hashlib.sha256(v).hexdigest() for k, v in files.items()},
                'passed': checks}
    (out / 'preview.json').write_text(json.dumps(manifest, indent=2)+'\n', encoding='utf-8')
    print('PASS', archive)


if __name__ == '__main__':
    preview()
