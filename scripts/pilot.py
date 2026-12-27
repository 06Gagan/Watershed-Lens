"""Package the checked-in offline app separately from the first-use scoring key."""
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
FILES = ('index.html', 'assets/d8.js', 'assets/terrain.js')


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def build():
    subprocess.run(['node', '-e', "require('./scripts/ui.cjs').check()"],
                   cwd=ROOT, check=True)
    revision = git('rev-parse', 'HEAD').decode().strip()
    app = {name: git('show', revision + ':' + name) for name in FILES}
    for name, data in app.items():
        if (ROOT / name).read_bytes().replace(b'\r\n', b'\n') != data.replace(b'\r\n', b'\n'):
            raise SystemExit('Uncommitted runtime file: ' + name)
    if b'id="guideRules"' not in app['index.html']:
        raise SystemExit('The selected build predates guided demos.')
    parent = ROOT / 'releases'
    parent.mkdir(exist_ok=True)
    out = Path(tempfile.mkdtemp(prefix='first-use-', dir=parent))
    instructions = """Watershed Lens | First visit

Extract the entire ZIP. Keep the assets folder beside index.html.
Wait for the facilitator before opening index.html in your browser.
Use only the fictional examples. No account or upload is needed.
Say what you are trying, what you expect and what you see.
You may skip any question or stop at any time.
"""
    archive = out / 'Participant.zip'
    with zipfile.ZipFile(archive, 'x', compression=zipfile.ZIP_DEFLATED) as z:
        z.writestr('START.txt', instructions)
        for name, data in app.items():
            z.writestr(name, data)
    with zipfile.ZipFile(archive) as z:
        assert set(z.namelist()) == {*FILES, 'START.txt'}
        assert all(z.read(name) == data for name, data in app.items())
    docs = ROOT / 'docs/review'
    html = (docs / 'facilitator.html').read_text(encoding='utf-8')
    html = html.replace('id="build" required', f'id="build" value="{revision[:12]}" readonly required')
    (out / 'facilitator.html').write_text(html, encoding='utf-8')
    (out / 'FIRST-USE.md').write_bytes((docs / 'FIRST-USE.md').read_bytes())
    manifest = {'appCommit': revision, 'sha256': {
        name: hashlib.sha256((out / name).read_bytes()).hexdigest()
        for name in ('Participant.zip', 'facilitator.html', 'FIRST-USE.md')}}
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
    return out


if __name__ == '__main__':
    print(build())
