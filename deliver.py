"""Plan or verify a Gridline batch locally. Remote operations require explicit flags."""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from time import monotonic, time

from verify import ROOT, ROOMS, changed, git, run, select

CACHE = ROOT / '.gridline-cache'
BROWSERS = {'tablet', 'phone', 'desktop', 'rooms', 'audit', 'offline'}


def scope(paths):
    routes, extra = set(), set()
    # Generated copies follow their source. Treat standalone public edits conservatively.
    sources = {Path(p).name for p in paths if p.startswith(('src/', 'web/'))}
    for name in paths:
        if name.endswith('.md'):
            continue
        if name.startswith('public/') and (name[7:] in sources or
              (name == 'public/sw.js' and sources) or (name == 'public/index.html' and 'page.html' in sources)):
            continue
        if name.startswith(('server/', 'netlify/', 'web/rooms', 'web/sync', 'web/room.', 'tests/fixture')):
            routes.add('rooms')
            extra.update(ROOMS)
        elif name in ('src/engine.js', 'src/coverage.js', 'src/sight.js'):
            extra.add('sight.mjs')
        elif name in ('src/assets.js', 'web/storage.js', 'web/load.js', 'web/sw.js'):
            routes.add('tablet')
            extra.add('cache.mjs')
        elif name.startswith(('src/ui.', 'src/page.', 'src/menu.', 'src/overlays.', 'src/share.')):
            routes.update(('phone', 'audit'))
        elif name == 'package_offline.py':
            routes.add('offline')
        else:
            routes.update(('tablet', 'audit', 'rooms'))
            extra.update(ROOMS + ['sight.mjs', 'workflow.py'])
    return sorted(extra - set(select(paths))), sorted(routes)


def index(term):
    pattern = re.compile(r'^(?:export )?(?:async )?(?:function |def |class |const )([\w$]+)')
    for path in git('ls-files', 'src', 'server', 'web', 'tests', '*.py').splitlines():
        if not path.endswith(('.js', '.mjs', '.py', '.cjs')):
            continue
        for n, line in enumerate((ROOT / path).read_text().splitlines(), 1):
            match = pattern.match(line.strip())
            if match and term.lower() in match[1].lower():
                print(f'{path}:{n} {match[1]}')


def docs(paths):
    for name in paths:
        path = ROOT / name
        if name.endswith('.md') and path.is_file():
            for link in re.findall(r'\]\(([^ )]+)', path.read_text()):
                target = link.split('#')[0]
                if target and ':' not in target and not (path.parent / target).exists():
                    raise SystemExit(f'{name} missing link {target}')


def verify(paths, extra, routes, base, log):
    def step(name, *args):
        start = monotonic()
        try:
            run(*args)
        finally:
            log['seconds'][name] = round(monotonic()-start, 3)

    docs(paths)
    step('focused', sys.executable, 'verify.py', 'changed', '--base', base)
    if routes or extra:
        flags = ['--offline'] if 'offline' in routes else []
        step('build', sys.executable, 'build.py', *flags)
    for case in extra:
        step(case, sys.executable if case.endswith('.py') else 'node', 'tests/'+case)
    if 'offline' in routes:
        step('archive', sys.executable, 'package_offline.py')
    if routes:
        step('browser', sys.executable, 'tests/browser_quick.py', *routes)


def gh(*args):
    return subprocess.check_output(['gh', *args], text=True).strip()


def publish(base, head, branch):
    if base != 'origin/main' or branch in ('', 'main', 'master'):
        raise SystemExit('Publish from a feature branch against origin/main')
    if git('status', '--porcelain') or git('rev-parse', 'HEAD') != head:
        raise SystemExit('Commit and verify all changes before publishing')
    gh('auth', 'status')
    run('git', 'push', 'origin', head+':refs/heads/'+branch)
    prs = json.loads(gh('pr', 'list', '--head', branch, '--base', 'main', '--json', 'url'))
    return prs[0]['url'] if prs else gh('pr', 'create', '--head', branch, '--base', 'main', '--fill')


def reusable(prior, current):
    return (prior.get('success') and prior.get('clean') and current['clean']
            and all(prior.get(k) == current[k] for k in ('tree','paths','runtime','routes','tests')))


def main():
    os.chdir(ROOT)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode', choices=['plan', 'check', 'index', 'publish', 'watch', 'merge', 'deployment'])
    parser.add_argument('--base', default='origin/main')
    parser.add_argument('--symbol')
    parser.add_argument('--revision')
    parser.add_argument('--reuse', action='store_true', help='Reuse a matching clean local check only')
    args = parser.parse_args()
    if args.reuse and args.mode != 'check':
        parser.error('--reuse only applies to local checks')
    if args.mode == 'index':
        if not args.symbol:
            parser.error('index requires --symbol')
        return index(args.symbol)
    if args.mode == 'deployment':
        if not re.fullmatch('[a-f0-9]{40}', args.revision or ''):
            parser.error('deployment requires --revision FULL_MERGE_SHA')
        runs = json.loads(gh('run','list','--event','push','--branch','main','--commit',args.revision,
                             '--workflow','checks.yml','--json','databaseId,url'))
        if not runs:
            raise SystemExit('No main run found for this revision')
        jobs = json.loads(gh('run','view',str(runs[0]['databaseId']),'--json','jobs'))['jobs']
        pages = next((job for job in jobs if job['name']=='pages'), None)
        print(runs[0]['url'], pages and (pages['conclusion'] or pages['status']))
        if not pages or pages['conclusion'] != 'success':
            raise SystemExit('Pages deployment not confirmed')
        return
    head = git('rev-parse', 'HEAD')
    branch = git('branch', '--show-current')
    paths = changed(args.base)
    extra, routes = scope(paths)
    log = dict(start=time(), head=head, tree=git('rev-parse','HEAD^{tree}'),
               mode=args.mode, files=len(paths), routes=routes, tests=select(paths)+extra,
               skipped_routes=sorted(BROWSERS-set(routes)), seconds={}, success=False)
    print(len(paths), 'paths | tests', *log['tests'], '| browser', *routes, flush=True)
    if args.mode == 'plan':
        return
    CACHE.mkdir(exist_ok=True)
    log['clean'] = not git('status','--porcelain')
    if args.mode in ('check','publish'):
        log['runtime'] = [sys.version, subprocess.check_output(['node','-v'],text=True).strip(),
                          os.getenv('GRIDLINE_CHROMIUM'),os.getenv('PLAYWRIGHT_BROWSERS_PATH')]
        log['paths'] = paths
        history = CACHE/'delivery.jsonl'
        if args.reuse and history.exists() and log['clean']:
            for line in reversed(history.read_text().splitlines()):
                try:
                    prior = json.loads(line)
                except ValueError:
                    continue
                if prior.get('mode') in ('check','publish'):
                    if reusable(prior, log):
                        print('Reused clean local verification', prior['head'][:10])
                        return
                    break
    start = monotonic()
    try:
        if args.mode in ('check','publish'):
            verify(paths, extra, routes, args.base, log)
            log['clean'] = log['clean'] and not git('status','--porcelain') and git('rev-parse','HEAD') == head
            if args.mode == 'publish':
                print(publish(args.base, head, branch))
        else:
            watch(head, branch, args.mode == 'merge', log)
        log['success'] = True
    finally:
        log['elapsed'] = round(monotonic()-start, 3)
        with (CACHE/'delivery.jsonl').open('a') as f:
            print(json.dumps(log), file=f)


def watch(head, branch, merge, log):
    if not branch or branch == 'main':
        raise SystemExit('Select the feature branch first')
    pr = json.loads(gh('pr','view',branch,'--json','number,headRefOid,baseRefName,state'))
    if pr['headRefOid'] != head or pr['baseRefName'] != 'main' or pr['state'] != 'OPEN':
        raise SystemExit('PR revision or base changed')
    number = str(pr['number'])
    start = monotonic()
    run('gh','pr','checks',number,'--watch','--interval','60','--fail-fast')
    log['seconds']['ci_wait'] = round(monotonic()-start, 3)
    checks = json.loads(gh('run','list','--event','pull_request','--branch',branch,
                           '--commit',head,'--json','workflowName,conclusion'))
    required = {'Gridline checks','Browser and offline checks'}
    latest = {}
    for check in checks:
        latest.setdefault(check['workflowName'], check['conclusion'])
    if any(latest.get(name) != 'success' for name in required):
        raise SystemExit('Both regression and browser workflows must pass')
    if merge:
        if git('status','--porcelain') or git('rev-parse','HEAD') != head:
            raise SystemExit('Local revision changed')
        run('gh','pr','merge',number,'--merge','--match-head-commit',head)
        run('git','fetch','origin','main')
        sha = gh('pr','view',number,'--json','mergeCommit','--jq','.mergeCommit.oid')
        log['merge'] = sha
        log['identical_tree'] = git('rev-parse',sha+'^{tree}') == log['tree']
        print('Merged tree matches tested PR:', log['identical_tree'])
        print('Check automatic Pages job with python deliver.py deployment --revision', sha)


if __name__ == '__main__':
    main()
