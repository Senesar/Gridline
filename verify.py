"""Local verification levels. Run from any directory with Python 3.10+ and Node 22."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import tempfile
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
TESTS = ROOT / 'tests'
CORE = ['check15.cjs', 'recovery.mjs']
ROOMS = ['protocol.mjs', 'accounts.mjs', 'live.mjs', 'netlify.mjs']
FULL = ['cache.mjs', 'stress.mjs', 'smoke15.js']


def run(*args):
    with tempfile.TemporaryFile() as log:
        result = subprocess.run(args, cwd=ROOT, stdout=log, stderr=subprocess.STDOUT)
        if result.returncode:
            log.seek(max(0, log.tell() - 4096))
            tail = log.read().decode(errors='replace').splitlines()[-16:]
            raise SystemExit(f"Failed {args} ({result.returncode})\n" + "\n".join(tail))
    print('OK', *args, flush=True)


def node_test(name):
    run('node', 'tests/' + name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('level', choices=['changed', 'handoff', 'quick', 'standard', 'full'])
    parser.add_argument('files', nargs='*', help='Quick only. Changed JS, Python or test files')
    parser.add_argument('--base', help='Include branch changes since the merge base')
    args = parser.parse_args()
    if args.base and args.level not in ('changed', 'handoff'):
        parser.error('--base requires changed or handoff')
    if args.files and args.level != 'quick':
        parser.error('File selection is only available for quick checks')
    if args.level in ('changed', 'handoff'):
        return report(args.level, args.base)
    if args.level == 'quick':
        if not args.files:
            for name in CORE:
                node_test(name)
        for name in args.files:
            path = (ROOT / name).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                parser.error('Expected a repository file: ' + name)
            if path.suffix == '.py':
                compile(path.read_bytes(), str(path), 'exec')
            elif path.suffix in {'.mjs', '.cjs', '.js'}:
                run('node', '--check', str(path))
                if path.parent == TESTS and path.name not in {'fixture.mjs','smoke15.js','delivery.mjs','cache.mjs'}:
                    node_test(path.name)
            else:
                parser.error('Expected a Python or JavaScript file: ' + name)
        return

    full = args.level == 'full'
    run(sys.executable, 'build.py', *(['--offline'] if full else []))
    cases = CORE + ROOMS + ['sight.mjs'] + (FULL if full else [])
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(node_test, cases))
    if full:
        run(sys.executable, 'tests/assets.py')
        run(sys.executable, 'build.py', '--netlify')
        node_test('delivery.mjs')
        run(sys.executable, 'package_offline.py')
        run(sys.executable, 'tests/browser.py')
    else:
        run(sys.executable, 'tests/browser_quick.py')


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).rstrip('\n')


def changed(base):
    revision = git('merge-base', 'HEAD', base) if base else 'HEAD'
    paths = set(git('diff', '--no-renames', '--name-only', '-z', revision).split('\0'))
    paths.update(git('ls-files', '--others', '--exclude-standard', '-z').split('\0'))
    return sorted(paths - {''})


def select(paths):
    tests = set()
    for path in paths:
        if path.endswith('.md'):
            continue
        if path.startswith(('server/', 'netlify/', 'web/rooms', 'web/sync', 'tests/fixture')):
            tests.update(['protocol.mjs', 'accounts.mjs'])
        elif path in ('src/engine.js', 'src/coverage.js'):
            tests.add('check15.cjs')
        elif path in ('src/assets.js', 'web/load.js', 'web/storage.js'):
            tests.add('recovery.mjs')
        else:
            tests.update(CORE)
        if path.startswith('tests/') and Path(path).name in CORE + ROOMS[:2]:
            tests.add(Path(path).name)
    return sorted(tests)


def report(mode, base):
    paths = changed(base)
    if mode == 'handoff':
        print(git('status', '-sb', '--untracked-files=no').splitlines()[0])
        print(git('log', '-3', '--format=%h %s'))
        print(len(paths), 'changed paths', *paths[:12])
        print((ROOT / 'PROGRESS.md').read_text().split('## Verification')[0].strip())
        return
    for name in paths:
        path = ROOT / name
        if not path.is_file() or not path.resolve().is_relative_to(ROOT) or name.startswith('public/'):
            continue
        if path.suffix == '.py':
            compile(path.read_bytes(), name, 'exec')
        elif path.suffix in {'.js', '.cjs', '.mjs'}:
            run('node', '--check', name)
    cases = select(paths)
    for case in cases:
        node_test(case)
    print(len(paths), 'changed paths,', len(cases), 'focused tests. Integration and browser coverage excluded.')


if __name__ == '__main__':
    main()
