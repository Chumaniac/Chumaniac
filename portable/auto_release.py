"""Coordinate reviewed main branches on an Apple Silicon Mac. Plan only unless --apply."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date
import json
import os
from pathlib import Path
import re
import subprocess

PROFILE = 'Chumaniac'
TAPE = 'skilltape'
EXTERNAL = ('shiye-notes', 'skillsync')
REPOS = (PROFILE, *EXTERNAL, TAPE)
LAUNCHER = ('portable/main.go','portable/go.mod','portable/build.py')
WORKBENCH = ('portable/workbench.mjs','portable/workbench.py')
HOME = Path(os.environ.get('CHUMANIAC_RELEASE_HOME', Path.home() / 'Library/Application Support/Chumaniac/Releases')).resolve()
CACHE = HOME / 'cache'
COORDINATOR = ('auto_release.py', 'release.py', 'release_assets.py', 'release_links.py', 'build.py')


def check_runner(reviewed):
    # versions.json changes as releases advance. Only the executable files are installed code.
    here = Path(__file__).resolve().parent
    for name in COORDINATOR:
        require((here/name).read_bytes() == (reviewed/name).read_bytes(),
                'Reinstall reviewed coordinator before applying changes: ' + name)


def check_builders(entries):
    from release import check_desktop_run
    for entry in entries:
        if entry['app'] in EXTERNAL:
            check_desktop_run(api(PROFILE, 'actions/runs/' + entry['run']), entry['builder'])


def source(repo):
    return HOME / 'repos' / repo


def run(*args, cwd=None, timeout=300):
    return subprocess.check_output(args, text=True, cwd=cwd, timeout=timeout).strip()


def git(repo, *args):
    return run('git', *args, cwd=source(repo))


def gh(repo, *args, timeout=240):
    return run('gh', *args, '-R', 'Chumaniac/' + repo, timeout=timeout)


def api(repo, path):
    return json.loads(run('gh', 'api', 'repos/Chumaniac/' + repo + '/' + path))


def save(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
    temp.replace(path)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def refresh(repo):
    url = 'https://github.com/Chumaniac/' + repo + '.git'
    root = source(repo)
    if not root.exists():
        run('git', 'clone', '--quiet', url, root, timeout=900)
    require(git(repo, 'remote', 'get-url', 'origin') == url and not git(repo, 'status', '--porcelain'),
            'Wrong origin or modified release checkout: ' + repo)
    git(repo, 'fetch', '--quiet', 'origin', 'refs/heads/main:refs/remotes/origin/main', '--tags')
    git(repo, 'checkout', '--quiet', '--detach', 'origin/main')
    return git(repo, 'rev-parse', 'HEAD')


def affects(app, path):
    if path.endswith('.md') or path.split('/')[-1] in ('SHOWCASE-MANIFEST.json', 'LICENSE'):
        return False
    if app not in (*EXTERNAL, TAPE):
        if path in LAUNCHER:
            return True
        if path in WORKBENCH:
            return app == 'haptic-bridge-app'
        prefix = 'projects/' + app + '/'
        if not path.startswith(prefix):
            return False
        path = path[len(prefix):]
    elif app == 'skillsync' and path in WORKBENCH:
        return True
    return not (path.startswith(('.github/', 'docs/', 'tests/', 'test/', '.git')) or
                '/tests/' in path or path.endswith(('.test.ts', '.spec.ts')))


def changed(app, before, after, *, builder=False):
    repo = PROFILE if builder else (app if app in (*EXTERNAL,TAPE) else PROFILE)
    git(repo, 'merge-base', '--is-ancestor', before, after)
    paths = git(repo, 'diff', '--no-renames', '--name-only', before, after).splitlines()
    if builder:
        return any(p in LAUNCHER or (app == 'skillsync' and p in WORKBENCH) for p in paths)
    return any(affects(app, p) for p in paths)


def retry_capacity(repo, workflow):
    """Only retry unassigned jobs with a GitHub capacity annotation. Never rerun a build failure."""
    if workflow.get('conclusion') not in ('cancelled','failure') or workflow.get('run_attempt',3)>2:
        return False
    run_id=str(workflow['id'])
    receipt=CACHE/'capacity'/repo/(run_id+'-'+str(workflow['run_attempt'])+'.json')
    if receipt.exists():
        return False
    jobs=api(repo,'actions/runs/'+run_id+'/jobs?filter=latest&per_page=100')['jobs']
    for job in jobs:
        if job['conclusion'] not in ('cancelled','failure') or job.get('runner_name') or job.get('steps'):
            continue
        job_id=str(job['id'])
        notes=api(repo,'check-runs/'+job_id+'/annotations')
        if not any('not acquired by Runner of type hosted' in a['message'] for a in notes):
            continue
        save(receipt,{'job':job_id,'commit':workflow['head_sha']})
        gh(repo,'run','rerun',run_id,'--job',job_id)
        print('Requeued unassigned job',repo,run_id,job_id,flush=True)
        return True
    return False


def gate(repo, head):
    checks = {PROFILE:'experiences', 'shiye-notes':'check', 'skillsync':'skillsync', TAPE:'ci'}
    workflows = {checks[repo]}
    if repo == TAPE:
        workflows.add('user-edition')
    runs = api(repo, 'actions/runs?head_sha=' + head + '&per_page=100')['workflow_runs']
    if repo!=PROFILE:
        workflows.add('pages')
    statuses = {}
    for item in runs:
        if item['event'] in ('push','workflow_dispatch') and item['head_branch'] == 'main' and item['head_sha'] == head:
            if item['event'] != 'push' and not item['path'].endswith('/pages.yml'):
                continue
            name=Path(item['path']).stem
            if name in workflows and name not in statuses:
                statuses[name]=item['conclusion'] or item['status']
                if statuses[name] in ('cancelled','failure'):
                    retry_capacity(repo,item)
    if repo!=PROFILE and 'pages' not in statuses and all(statuses.get(w)=='success' for w in workflows-{'pages'}):
        stamp=CACHE/'pages'/repo/(head+'.json')
        if not stamp.exists() and api(repo,'commits/main')['sha']==head:
            save(stamp,{'dispatching':True})
            url=gh(repo,'workflow','run','pages.yml','--ref','main')
            save(stamp,{'url':url})
        return False
    return all(statuses.get(workflow) == 'success' for workflow in workflows)


def plan(heads):
    base = source(PROFILE)
    previous = json.loads((base/'portable/desktop/baseline.json').read_text())
    gallery = (base/'projects/index.html').read_text()
    tag = re.search(r'/skilltape/releases/tag/(v\d+\.\d+\.\d+)"', gallery)[1]
    previous[TAPE] = {'tag':tag, 'commit':git(TAPE,'rev-parse',tag+'^{commit}')}
    candidates = {}
    for app, old in previous.items():
        repo = app if app in (*EXTERNAL, TAPE) else PROFILE
        head = heads[repo]
        # Finish publishing verified links even if another main commit arrived meanwhile.
        receipts = (json.loads(f.read_text()) for f in (CACHE/app).glob('*/state.json'))
        current = [r for r in receipts if r['previous'] == old['tag']]
        # Recover original in-flight requests even after another builder commit.
        active = [r for r in current if r.get('verified') or r.get('run') or r.get('dispatching')]
        if active:
            require(len(active)==1,'Conflicting release receipts for '+app)
            entry=active[0]
            require((entry['app'],entry['repo'])==(app,repo),'Unexpected receipt')
            require(entry.get('verified') or entry['head']==head, 'Reconcile the existing run before changing product source')
            candidates[app]=entry
            continue
        if not changed(app, old['commit'], head) and not (
                app in EXTERNAL and changed(app, old['builder'], heads[PROFILE], builder=True)):
            continue
        entry = next((r for r in current if r['head']==head and (app not in EXTERNAL or r['builder']==heads[PROFILE])), None)
        if entry:
            require((entry['app'],entry['repo'])==(app,repo),'Unexpected receipt')
        else:
            if app == TAPE:
                new = 'v' + json.loads((source(TAPE)/'apps/skilltape-console/package.json').read_text())['version']
                require(re.fullmatch(r'v\d+\.\d+\.\d+',new), 'Invalid SkillTape version')
            else:
                stem = old['tag'].split('desktop-')[0]+'desktop-'+date.today().strftime('%Y.%m.%d')+'.'
                sequence = int(old['tag'].split('.')[-1])+1 if old['tag'].startswith(stem) else 1
                new = stem+str(sequence)
            entry = dict(app=app, repo=repo, head=head, builder=heads[PROFILE], previous=old['tag'], tag=new)
            if app in EXTERNAL:
                entry['separateBuilder']=True
        candidates[app]=entry
    return candidates


def folder(entry):
    key = entry['head']
    if entry.get('separateBuilder'):
        key += '-' + entry['builder']
    return CACHE / entry['app'] / key


def record(entry):
    save(folder(entry)/'state.json',entry)


def dispatch(entry):
    if entry.get('run'):
        return
    require(not entry.get('dispatching'), 'Dispatch outcome unknown. Reconcile the existing run first.')
    app = entry['app']
    args = ['workflow','run','desktop.yml','--ref','main','-f','project='+app,'-f','source=candidate']
    if app in EXTERNAL:
        args += ['-f','revision='+entry['head']]
    require(api(PROFILE,'commits/main')['sha']==entry['builder'],'Builder changed before dispatch')
    entry['dispatching']=True
    record(entry)
    url = gh(PROFILE,*args)
    entry['run'] = re.search(r'/runs/(\d+)',url)[1]
    del entry['dispatching']
    record(entry)
    print(app,url,flush=True)


def main():
    import fcntl
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply',action='store_true')
    args = parser.parse_args()
    os.umask(0o077)
    (HOME/'repos').mkdir(parents=True,exist_ok=True)
    lock=(HOME/'lock').open('a')
    try:
        fcntl.flock(lock, fcntl.LOCK_EX|fcntl.LOCK_NB)
    except BlockingIOError:
        print('Coordinator already running')
        return
    require(run('gh','api','user','--jq','.login') == PROFILE, 'Wrong GitHub account')
    with ThreadPoolExecutor(4) as workers:
        heads=dict(zip(REPOS,workers.map(refresh,REPOS)))
    if args.apply:
        check_runner(source(PROFILE)/'portable')
    batch=CACHE/'batch.json'
    if args.apply and batch.exists():
        update_links(json.loads(batch.read_text()))
        return
    queue=plan(heads)
    print('Plan:',[(app,e['tag'],e['head'][:10]) for app,e in queue.items()],flush=True)
    if not args.apply or not queue:
        return
    advance(queue,heads)


def update_links(entries):
    from release_links import review
    check_builders(entries)
    pending=CACHE/'batch.json'
    if not pending.exists():
        save(pending,entries)
    done=True
    for e in entries:
        if e['app'] in EXTERNAL:
            done=review(e['app'],[e]) and done
    if not done or not review(PROFILE,entries):
        return
    head=refresh(PROFILE)
    if not gate(PROFILE,head):
        print('Waiting for Pages',head,flush=True)
        return
    expected=json.loads(run('node','projects/downloads.mjs',cwd=source(PROFILE)))
    online=json.loads(run('curl','-fsSL','--max-time','60','https://chumaniac.github.io/Chumaniac/downloads.json?rev='+head))
    require(online==expected,'Published catalog has not caught up')
    for e in entries:
        require(e['verified']['url'] in (source(PROFILE)/'README.md').read_text(),'Profile link missing')
    print('Profile, gallery and live downloads verified',head,flush=True)
    pending.rename(CACHE/('published-'+head+'.json'))


def advance(queue,heads):
    from release_assets import build_apple, collect, publish, skilltape
    from release_links import review
    ready={r:gate(r,heads[r]) for r in {PROFILE,*(e['repo'] for e in queue.values())}}
    print('Main checks:',ready,flush=True)
    failed=[]
    def attempt(app, fn, *args):
        try:
            return fn(*args)
        except (ValueError, OSError, subprocess.SubprocessError, KeyError, StopIteration) as error:
            failed.append(app)
            print('Paused',app,type(error).__name__,str(error)[:200] if isinstance(error,ValueError) else '',flush=True)
    for app,e in queue.items():
        if not ready[e['repo']] or 'verified' in e:
            continue
        if app==TAPE:
            if e['previous']==e['tag']:
                attempt(app,review,TAPE,[e],True)
            else:
                attempt(app,skilltape,e)
        elif ready[PROFILE]:
            attempt(app,dispatch,e)
    for app,e in queue.items():
        if app==TAPE or not e.get('run') or 'verified' in e or not ready[e['repo']] or not ready[PROFILE]:
            continue
        attempt(app,build_apple,e)
        if app in failed:
            continue
        sums=attempt(app,collect,e)
        if sums:
            attempt(app,publish,e,sums)
    # Keep the selected builder main stable while any Windows/Linux runs still use it.
    complete=[e for e in queue.values() if 'verified' in e]
    if complete and not any(e.get('run') and 'verified' not in e and e['app'] not in failed
                            for e in queue.values() if e['app']!=TAPE):
        update_links(complete)
    if failed:
        raise SystemExit('Review required for: '+', '.join(sorted(set(failed))))


if __name__ == '__main__':
    main()
