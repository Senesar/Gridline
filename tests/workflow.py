"""Small local fixtures for developer tooling. No installed map packs required."""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
from verify import CORE, select

assert select(['README.md']) == []
assert select(['web/rooms.js']) == ['accounts.mjs', 'protocol.mjs']
assert select(['src/assets.js']) == ['recovery.mjs']
assert set(select(['unknown'])) == set(CORE)

with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    for folder in ('src', 'web'):
        shutil.copytree(root / folder, work / folder)
    data = work / 'public/data'
    (data / 'grid').mkdir(parents=True)
    (data / 'manifest.json').write_text('{"grids":{}}')
    asset = data / 'grid/test.bin'
    asset.write_bytes(b'123')
    output = work / 'dist/catalog.js'
    cache = work / '.gridline-cache/terrain.json'

    def build(*flags):
        subprocess.run([sys.executable, root / 'build.py', '--netlify', *flags],
                       cwd=work, check=True, stdout=subprocess.DEVNULL)
        return output.read_bytes()

    original = build('--incremental')
    stamp = output.stat().st_mtime_ns
    assert build('--incremental') == original and output.stat().st_mtime_ns == stamp
    asset.write_bytes(b'456')
    updated = build('--incremental')
    assert updated != original and updated == build()
    cache.write_text('{')
    assert build('--incremental') == updated
    asset.unlink()
    assert build('--incremental') != updated and json.loads(cache.read_text()) == {}

from deliver import scope, reusable
assert scope(['CHANGELOG.md']) == ([], [])
assert scope(['web/sync.js'])[1] == ['rooms']
assert 'audit' in scope(['src/page.html'])[1]
assert 'offline' in scope(['package_offline.py'])[1]
assert 'rooms' in scope(['build.py'])[1]
record = dict(tree='abc', paths=['src/ui.js'], runtime=['22'], routes=['phone'],
              tests=['recovery.mjs'], clean=True, success=True)
assert reusable(record, dict(record, head='different'))
for key in record:
    assert not reusable(dict(record, **{key:False}), record)

from unittest.mock import patch
from deliver import watch

pr = json.dumps(dict(number=7, headRefOid='abc', baseRefName='main', state='OPEN'))
checks = [dict(workflowName=name, conclusion='success')
          for name in ('Gridline checks', 'Browser and offline checks')]
with patch('deliver.gh', side_effect=[pr,json.dumps(checks)]), patch('deliver.run') as command:
    watch('abc','topic',False,dict(seconds={}))
    assert command.call_count == 1 and '--watch' in command.call_args.args
for head, runs in [('stale',checks), ('abc',checks[:1]), ('abc',[dict(checks[0], conclusion='failure'),*checks])]:
    with patch('deliver.gh',side_effect=[pr,json.dumps(runs)]), patch('deliver.run') as command:
        try:
            watch(head,'topic',True,dict(seconds={}))
        except SystemExit:
            pass
        else:
            raise AssertionError('Unsafe merge allowed')
        assert all('merge' not in call.args for call in command.call_args_list)
print('Workflow checks passed')
