"""Local verification levels. Run from any directory with Python 3.10+ and Node 22."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
TESTS = ROOT / 'tests'
CORE = ['check15.cjs', 'recovery.mjs']
ROOMS = ['protocol.mjs', 'accounts.mjs', 'live.mjs', 'netlify.mjs']
FULL = ['cache.mjs', 'stress.mjs', 'smoke15.js']


def run(*args):
    print('+', *args, flush=True)
    subprocess.run(args, cwd=ROOT, check=True)


def node_test(name):
    run('node', 'tests/' + name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('level', choices=['quick', 'standard', 'full'])
    parser.add_argument('files', nargs='*', help='Quick only. Changed JS, Python or test files')
    args = parser.parse_args()
    if args.files and args.level != 'quick':
        parser.error('File selection is only available for quick checks')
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


if __name__ == '__main__':
    main()
