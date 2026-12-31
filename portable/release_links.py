"""Update the current download targets through ordinary checked PRs, preserving history."""
from datetime import date
import hashlib
import json
from pathlib import Path
import re
import sys
import tempfile

from auto_release import PROFILE, EXTERNAL, TAPE, CACHE, api, gh, git, run, save, source, require


def replace_links(text, e):
    repo, old, new = e['repo'], e['previous'], e['tag']
    # The two external projects share a tag pattern. Scope substitutions to their respective repository.
    prefix='https://github.com/Chumaniac/'+repo+'/releases/'
    for kind in ('tag/','download/'):
        text=text.replace(prefix+kind+old, prefix+kind+new)
    if repo==TAPE:
        for stem in ('skilltape-app-', 'skilltape-'):
            text=text.replace(prefix+'download/'+new+'/'+stem+old+'-',prefix+'download/'+new+'/'+stem+new+'-')
    return text


def update_profile(root, entries):
    baseline=root/'portable/desktop/baseline.json'
    versions=root/'portable/versions.json'
    pins=versions.read_text()
    records=json.loads(baseline.read_text())
    pages=['README.md','projects/index.html','projects/README.md','projects/downloads.md','portable/README.md']
    for e in entries:
        app=e['app']
        data=e['verified']
        require(data['commit']==e['head'] and data['tag']==e['tag'],'Unverified link target')
        if app==TAPE:
            continue
        prior=records[app]
        require(prior['tag']==e['previous'],'Public baseline advanced')
        if app in EXTERNAL:
            prior['builder']=e['builder']
            old=prior['commit']
            pin=json.loads(pins)[app][1]
            require(pin['published']==old and pin.get('candidate',e['head'])==e['head'],'Conflicting candidate pin')
            pins=re.sub(r'"published"\s*:\s*"'+old+r'"(?:,\s*"candidate"\s*:\s*"'+e['head']+r'")?',
                        '"published":"'+e['head']+'"', pins)
            intro=root/'portable/README.md'
            intro.write_text(intro.read_text().replace(old,e['head']).replace(old[:10],e['head'][:10]))
        else:
            pages.append('projects/'+app+'/README.md')
        prior.update(tag=e['tag'],commit=e['head'],files={n:data['files'][n] for n in prior['files']})
    save(baseline,records)
    versions.write_text(pins)
    for page in pages:
        path=root/page
        content=path.read_text()
        for e in entries:
            content=replace_links(content,e)
        path.write_text(content)
    catalog=json.loads(run('node','projects/downloads.mjs',cwd=root))
    for e in entries:
        item=catalog[e['app']]
        prefix=e['verified']['url'].replace('/tag/','/download/')+'/'
        for os_name in ('Windows','Mac','Linux'):
            require(item[os_name] and all(o['url'].startswith(prefix) and o['url'][len(prefix):] in e['verified']['files']
                                           for o in item[os_name]),'Unverified gallery download')
        for name in ('README.md','projects/index.html','projects/README.md'):
            require(e['verified']['url'] in (root/name).read_text(),'Missing current release in '+name)
    return pages+['portable/desktop/baseline.json','portable/versions.json']


def update_product(root,e):
    files=['README.md']+(['README.en.md'] if e['app']=='skillsync' else [])
    for file in files:
        path=root/file
        content=replace_links(path.read_text(),e)
        old=e['previous'].removeprefix('desktop-')
        new=e['tag'].removeprefix('desktop-')
        content=content.replace('['+old+']','['+new+']').replace('桌面版 '+old+']','桌面版 '+new+']')
        require(e['verified']['url'] in content, 'Missing product link')
        path.write_text(content)
    return files


def prepare_patch(root,e):
    old=e['tag'][1:]
    pieces=old.split('.')
    new='.'.join([*pieces[:2],str(int(pieces[2])+1)])
    files=['README.md','README.en.md','docs/guides/installation.md','docs/guides/quickstart.md',
           'apps/skilltape-console/package.json','apps/skilltape-console/package-lock.json',
           'apps/skilltape-console-api/Cargo.toml','crates/skilltape-cli/Cargo.toml','Cargo.lock']
    for name in files:
        path=root/name
        text=path.read_text()
        if name=='Cargo.lock':
            text,n=re.subn(r'(name = "skilltape-(?:cli|console-api)"\nversion = ")'+re.escape(old)+'"',
                           lambda m:m[1]+new+'"',text)
            require(n==2,'Unexpected Cargo versions')
        elif name.endswith('.md'):
            text=text.replace(old,new)
        elif name.endswith('.json'):
            data=json.loads(text)
            require(data['version']==old,'Unexpected package version')
            data['version']=new
            if 'packages' in data:
                require(data['packages']['']['version']==old,'Unexpected lockfile')
                data['packages']['']['version']=new
            text=json.dumps(data,indent=2,ensure_ascii=False)+'\n'
        else:
            text=text.replace('version = "'+old+'"','version = "'+new+'"',1)
        require(text!=path.read_text(),'Missing previous version in '+name)
        path.write_text(text)
    link='https://github.com/Chumaniac/skilltape/compare/v'+old+'...v'+new
    log=root/'CHANGELOG.md'
    log.write_text(log.read_text().replace('# Changelog\n',f'# Changelog\n\n## {new} — {date.today()}\n\n- [Reviewed changes since v{old}]({link}).\n',1))
    notes='docs/releases/v'+new+'.md'
    require(not (root/notes).exists(),'Version already prepared')
    (root/notes).write_text(f'# SkillTape {new}\n\n[本次变更]({link})。网页与桌面版同步更新。\n\n'
                           'Windows x64、Ubuntu 24.04 amd64 和 Apple 芯片 Mac 可使用 skilltape-app 包。'
                           '下载后请核对 checksums.txt。Windows 未做代码签名，Mac 未经 Apple 公证。\n')
    run(sys.executable,'-m','unittest','scripts.test_user_documentation',cwd=root)
    return files+[notes,'CHANGELOG.md']


def clean_review(repo, branch, head):
    # Only remove our own merged tip. A concurrent push must leave the branch intact.
    require(re.fullmatch(r'codex/(?:version|downloads)-'+re.escape(repo)+r'-[0-9a-f]{16}', branch),
            'Unexpected release branch')
    ref = 'refs/heads/' + branch
    remote = git(repo, 'ls-remote', '--heads', 'origin', ref)
    if not remote:
        return
    require(remote.split() == [head, ref], 'Release branch advanced after merge')
    git(repo, 'fetch', '--quiet', 'origin', 'refs/heads/main:refs/remotes/origin/main')
    git(repo, 'merge-base', '--is-ancestor', head, 'refs/remotes/origin/main')
    git(repo, 'push', '--force-with-lease='+ref+':'+head, 'origin', ':'+ref)


def review(repo, entries, prepare=False):
    digest=hashlib.sha256(json.dumps(sorted((e['app'],e['head'],e['tag']) for e in entries)).encode()).hexdigest()[:16]
    key=('version-' if prepare else 'downloads-')+repo+'-'+digest
    path=CACHE/'reviews'/(key+'.json')
    branch='codex/'+key
    title='chore(release): prepare SkillTape patch' if prepare else 'docs(downloads): sync verified desktop releases'
    state=json.loads(path.read_text()) if path.exists() else {}
    if not state:
        base=git(repo,'rev-parse','HEAD')
        require(not git(repo,'ls-remote','origin','refs/heads/'+branch),'Untracked branch already exists')
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)/'checkout'
            run('git','clone','--quiet','--no-hardlinks',source(repo),root,timeout=900)
            def local(*args):
                return run('git',*args,cwd=root)
            local('switch','-q','-c',branch,base)
            local('remote','set-url','origin','https://github.com/Chumaniac/'+repo+'.git')
            if prepare:
                files=prepare_patch(root,entries[0])
            elif repo==PROFILE:
                files=update_profile(root,entries)
            else:
                files=update_product(root,entries[0])
            local('add','--',*files)
            local('diff','--cached','--check')
            if not local('diff','--cached','--name-only'):
                return True
            local('commit','-m',title)
            if repo=='shiye-notes' or (repo==PROFILE and any(e['app']=='ordarc-experience-shell' for e in entries)):
                project=root if repo=='shiye-notes' else root/'projects/ordarc-experience-shell'
                run('npm','run','source:write',cwd=project)
                local('add',str(project/'SHOWCASE-MANIFEST.json'))
                local('commit','-m','chore(release): update source manifest')
                run('npm','run','source:verify',cwd=project)
            require(not local('status','--porcelain'),'Unexpected changes in release PR')
            state={'base':base,'head':local('rev-parse','HEAD')}
            save(path,state)
            local('push','origin','HEAD:refs/heads/'+branch)
    if not state.get('number'):
        require(git(repo,'ls-remote','origin','refs/heads/'+branch).split()[0]==state['head'],'Branch changed')
        existing=json.loads(gh(repo,'pr','list','--base','main','--head',branch,'--state','all','--json','number'))
        if existing:
            state['number']=existing[0]['number']
        else:
            body='准备下一个补丁版本，等待 PR、main 及安装包检查。' if prepare else '只更新已核验的三平台下载和源码记录。\n\n'+'\n'.join(e['verified']['url'] for e in entries)
            url=gh(repo,'pr','create','--base','main','--head',branch,'--title',title,'--body',body+'\n\n校验失败保留原链接，可回退此次合并。')
            state['number']=int(url.rsplit('/',1)[1])
            print(url,flush=True)
        save(path,state)
    number=str(state['number'])
    pr=json.loads(gh(repo,'pr','view',number,'--json','state,baseRefName,headRefName,headRefOid,mergeStateStatus,statusCheckRollup'))
    require(pr['headRefName']==branch and pr['headRefOid']==state['head'] and pr['baseRefName']=='main','PR changed after generation')
    if pr['state']=='MERGED':
        clean_review(repo, branch, state['head'])
        return True
    require(pr['state']=='OPEN','Release PR closed')
    checks=pr['statusCheckRollup']
    if not checks or pr['mergeStateStatus']!='CLEAN' or not all(c.get('conclusion') in ('SUCCESS','SKIPPED','NEUTRAL') for c in checks):
        print('Awaiting checks',repo,number,flush=True)
        return False
    require(api(repo,'commits/main')['sha']==state['base'],'Base advanced, review required')
    gh(repo,'pr','merge',number,'--merge','--match-head-commit',state['head'])
    if gh(repo,'pr','view',number,'--json','state','--jq','.state') != 'MERGED':
        return False
    clean_review(repo, branch, state['head'])
    return True
