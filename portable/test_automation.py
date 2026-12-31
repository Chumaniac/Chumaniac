import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import auto_release as flow
from release_assets import draft_assets
from release_links import replace_links


class Coordinator(unittest.TestCase):
    def test_coordinator_rejects_stale_runner_without_comparing_mutable_pins(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in flow.COORDINATOR:
                (root/name).write_bytes((Path(flow.__file__).parent/name).read_bytes())
            (root/'versions.json').write_text('{}')
            flow.check_runner(root)
            (root/'release_links.py').write_text('outdated')
            with self.assertRaisesRegex(ValueError, 'release_links'):
                flow.check_runner(root)

    def test_cleanup_requires_exact_merged_branch_and_ancestry(self):
        from release_links import clean_review
        branch = 'codex/downloads-shiye-notes-' + 'e'*16
        ref = 'refs/heads/' + branch
        head = 'a'*40
        with patch('release_links.git') as git:
            git.return_value = 'b'*40 + '\t' + ref
            with self.assertRaises(ValueError):
                clean_review('shiye-notes', branch, head)
            self.assertEqual(git.call_count, 1)
            git.reset_mock()
            git.side_effect = [head+'\t'+ref, '', ValueError('unmerged')]
            with self.assertRaisesRegex(ValueError, 'unmerged'):
                clean_review('shiye-notes', branch, head)
            self.assertFalse(any(call.args[1]=='push' for call in git.call_args_list))
            git.side_effect = [head+'\t'+ref, '', '', '']
            clean_review('shiye-notes', branch, head)
            git.assert_called_with('shiye-notes', 'push', '--force-with-lease='+ref+':'+head,
                                   'origin', ':'+ref)
            git.side_effect = ['']
            clean_review('shiye-notes', branch, head)

    def test_reused_release_rechecks_original_builder(self):
        entry = dict(app='shiye-notes', run='42', builder='original')
        info = dict(path='.github/workflows/desktop.yml', head_sha='original',
                    head_branch='main', event='workflow_dispatch', conclusion='success')
        with patch('auto_release.api', return_value=info):
            flow.check_builders([entry])
            with self.assertRaises(ValueError):
                flow.check_builders([{**entry, 'builder':'stale'}])

    def test_shared_desktop_sources_match_the_offline_copies(self):
        from shared_desktop import check_desktops, PUBLIC
        self.assertEqual(check_desktops(PUBLIC), [])
        with TemporaryDirectory() as tmp:
            other=Path(tmp)
            (other/'tests').mkdir()
            for name in ('LocalWebServer.swift','tests/ServerTests.swift'):
                (other/name).write_text('outdated')
            self.assertEqual(len(check_desktops([other])),2)

    def test_shared_patch_only_repairs_the_two_offline_files(self):
        from shared_desktop import desktop_patch, SOURCE, SHARED
        import subprocess
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            target = root / 'desktop'
            (target / 'tests').mkdir(parents=True)
            for name in SHARED:
                (target / name).write_text('outdated\n')
            (target / 'main.swift').write_text('product launcher')
            patch_bytes = desktop_patch(target)
            self.assertEqual((target / SHARED[0]).read_text(), 'outdated\n')
            subprocess.run(['git', 'apply', '-'], input=patch_bytes, cwd=root, check=True)
            for name in SHARED:
                self.assertEqual((target / name).read_bytes(), (SOURCE / name).read_bytes())
            self.assertEqual((target / 'main.swift').read_text(), 'product launcher')
            self.assertEqual(desktop_patch(target), b'')
            (target / SHARED[0]).unlink()
            (target / SHARED[0]).symlink_to(target / 'main.swift')
            with self.assertRaises(ValueError):
                desktop_patch(target)

    def test_sync_plan_exposes_manual_additions_deletions_and_local_exceptions(self):
        from runpy import run_path
        tools = Path(__file__).resolve().parents[1] / 'tools'
        plan = run_path(str(tools / 'sync-experience.py'))['review_plan']
        old, new = (b'100644', 'old'), (b'100644', 'new')
        source = {'added': new, 'vite.config.ts': new, 'view.js': new, 'same': old}
        target = {'removed': old, 'vite.config.ts': old, 'view.js': old, 'same': old}
        self.assertEqual(plan(source, target, {'vite.config.ts'}), {
            'sourceOnly': ['added'], 'targetOnly': ['removed'], 'modeChanges': [],
            'changed': ['view.js'], 'preserved': ['vite.config.ts']})
        target['view.js'] = (b'100755', 'old')
        self.assertEqual(plan(source, target, set())['modeChanges'], ['view.js'])

    def test_release_scope(self):
        for app in ('skillsync','shiye-notes','skilltape','inkwise-app'):
            for path in ('README.md','SHOWCASE-MANIFEST.json','docs/guide.md','tests/local.py'):
                self.assertFalse(flow.affects(app,path))
        self.assertTrue(flow.affects('skillsync','browser/main.ts'))
        self.assertTrue(flow.affects('shiye-notes','demo.tsx'))
        self.assertTrue(flow.affects('skilltape','crates/skilltape-cli/src/main.rs'))
        self.assertTrue(flow.affects('inkwise-app','projects/inkwise-app/demo/dist/app.js'))
        self.assertFalse(flow.affects('inkwise-app','projects/marine-fisheries-app/showcase/index.html'))
        self.assertFalse(flow.affects('inkwise-app','portable/desktop/baseline.json'))
        self.assertFalse(flow.affects('ordarc-experience-shell','projects/ordarc-experience-shell/SHOWCASE-MANIFEST.json'))

    def test_same_tag_in_independent_repos(self):
        old='desktop-2026.12.29.1'
        a='https://github.com/Chumaniac/skillsync/releases/download/'+old+'/app.zip'
        b=a.replace('skillsync','shiye-notes')
        line=replace_links(a+' '+b,dict(repo='skillsync',previous=old,tag='desktop-new'))
        self.assertEqual(line,a.replace(old,'desktop-new')+' '+b)

    def test_tape_filename_and_tag(self):
        old='https://github.com/Chumaniac/skilltape/releases/download/v0.6.3/skilltape-app-v0.6.3-linux.deb'
        self.assertEqual(replace_links(old,dict(repo='skilltape',previous='v0.6.3',tag='v0.6.4')),old.replace('v0.6.3','v0.6.4'))

    @patch('auto_release.api')
    def test_main_gate(self,query):
        runs=[dict(path='.github/workflows/'+name+'.yml',head_sha='current',head_branch='main',
                   event='push',conclusion='success') for name in ('ci','user-edition','pages')]
        query.return_value={'workflow_runs':runs}
        self.assertTrue(flow.gate('skilltape','current'))
        runs[0]['conclusion']='failure'
        self.assertFalse(flow.gate('skilltape','current'))
        runs[0]['conclusion']='success'
        runs[0]['head_sha']='unrelated'
        self.assertFalse(flow.gate('skilltape','current'))
        runs[0]['head_sha']='current'
        runs[0]['event']='pull_request'
        self.assertFalse(flow.gate('skilltape','current'))

    @patch('auto_release.gh')
    def test_no_duplicate_dispatch(self,gh):
        flow.dispatch({'run':'12'})
        with self.assertRaises(ValueError):
            flow.dispatch({'dispatching':True})
        gh.assert_not_called()

    def test_draft_must_match_each_local_file(self):
        with TemporaryDirectory() as tmp, patch('auto_release.CACHE', Path(tmp)):
            e=dict(tag='abc',app='test',head='code',run='456')
            dest=flow.folder(e)/'packages'
            dest.mkdir(parents=True)
            (dest/'test.zip').write_bytes(b'1')
            item=dict(name='test.zip',digest='sha256:hash',size=1,state='uploaded')
            info=dict(target_commitish='code',tag_name='abc',body='code 456',prerelease=False,assets=[item])
            self.assertEqual(draft_assets(info,e,{'test.zip':'hash','two':'sum'}),['two'])
            for key,bad in [('digest','sha256:other'),('size',2),('state','new'),('name','alien')]:
                with self.subTest(key=key),self.assertRaises(ValueError):
                    draft_assets({**info,'assets':[{**item,key:bad}]},e,{'test.zip':'hash'})

    def test_atomic_receipt(self):
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/'cache/test.json'
            flow.save(path,{'attempt':1})
            flow.save(path,{'attempt':2})
            self.assertEqual(json.loads(path.read_text()),{'attempt':2})
            self.assertEqual(list(path.parent.iterdir()),[path])

    def test_verified_links_are_reused_after_unrelated_main_moves(self):
        with TemporaryDirectory() as tmp, patch('auto_release.CACHE',Path(tmp)/'cache'), \
                patch('auto_release.source',return_value=Path(tmp)), patch('auto_release.git',return_value='tape'), \
                patch('auto_release.changed',return_value=False):
            base=Path(tmp)
            (base/'projects').mkdir()
            (base/'projects/index.html').write_text('/skilltape/releases/tag/v1.2.3"')
            flow.save(base/'portable/desktop/baseline.json',{'inkwise-app':{'tag':'old','commit':'abc'}})
            entry=dict(app='inkwise-app',repo=flow.PROFILE,head='tested',previous='old',tag='new',verified={'tag':'new'})
            flow.record(entry)
            self.assertEqual(flow.plan({flow.PROFILE:'later',flow.TAPE:'tape'}),{'inkwise-app':entry})
            flow.save(base/'portable/desktop/baseline.json',{'inkwise-app':{'tag':'new','commit':'tested'}})
            self.assertEqual(flow.plan({flow.PROFILE:'later',flow.TAPE:'tape'}),{})

    @patch('auto_release.gh')
    @patch('auto_release.api')
    def test_missing_web_build_dispatched_once(self,query,gh):
        gh.return_value='run'
        runs=[dict(path='.github/workflows/check.yml',head_sha='abc',head_branch='main',
                   event='push',conclusion='success')]
        query.side_effect=lambda repo,path: {'workflow_runs':runs} if path.startswith('actions/') else {'sha':'abc'}
        with TemporaryDirectory() as tmp,patch('auto_release.CACHE',Path(tmp)):
            self.assertFalse(flow.gate('shiye-notes','abc'))
            self.assertFalse(flow.gate('shiye-notes','abc'))
            gh.assert_called_once()
            runs.append({**runs[0],'path':'.github/workflows/pages.yml','event':'workflow_dispatch'})
            self.assertTrue(flow.gate('shiye-notes','abc'))

    @patch('auto_release.gh')
    @patch('auto_release.api')
    def test_capacity_retry_is_bounded_and_does_not_retry_test_failures(self,query,gh):
        job=dict(id=12,conclusion='cancelled',runner_name=None,steps=[])
        run=dict(id=42,run_attempt=1,head_sha='current',conclusion='cancelled')
        note={'message':'The job was not acquired by Runner of type hosted even after multiple attempts'}
        query.side_effect=lambda repo,path: {'jobs':[job]} if path.startswith('actions/') else [note]
        with TemporaryDirectory() as tmp,patch('auto_release.CACHE',Path(tmp)):
            self.assertFalse(flow.retry_capacity('skilltape',{**run,'run_attempt':3}))
            job['steps']=[{'conclusion':'failure'}]
            self.assertFalse(flow.retry_capacity('skilltape',run))
            job['steps']=[]
            self.assertTrue(flow.retry_capacity('skilltape',run))
            self.assertFalse(flow.retry_capacity('skilltape',run))
            gh.assert_called_once_with('skilltape','run','rerun','42','--job','12')

    def test_skilltape_checks_main_then_pushes_once_and_waits_for_release(self):
        import release_assets as assets
        with TemporaryDirectory() as tmp, patch('release_assets.source',return_value=Path(tmp)), \
                patch('release_assets.git') as git, patch('release_assets.api') as api, \
                patch('release_assets.record'), patch('auto_release.api') as checks:
            notes=Path(tmp)/'docs/releases/v1.0.1.md'
            notes.parent.mkdir(parents=True)
            notes.write_text('Release notes')
            e=dict(tag='v1.0.1',previous='v1.0.0',head='mainsha')
            git.return_value=''
            api.return_value={'sha':'mainsha'}
            runs=[dict(path='.github/workflows/'+name+'.yml',head_sha='mainsha',head_branch='main',
                       event='push',conclusion='success') for name in ('ci','user-edition','pages')]
            checks.return_value={'workflow_runs':runs}
            runs[0]['conclusion']='failure'
            with self.assertRaises(ValueError):
                assets.skilltape(e)
            self.assertNotIn('tagging',e)
            runs[0]['conclusion']='success'
            assets.skilltape(e)
            self.assertTrue(e['tagging'])
            git.assert_called_with('skilltape','push','origin','mainsha:refs/tags/v1.0.1')
            git.return_value='mainsha refs/tags/v1.0.1'
            api.return_value={'workflow_runs':[]}
            assets.skilltape(e)
            self.assertEqual(len([call for call in git.call_args_list if call.args[1]=='push']),1)

    def test_external_builder_only_change_reuses_inflight_without_reusing_old_release(self):
        with TemporaryDirectory() as tmp, patch('auto_release.CACHE',Path(tmp)/'cache'), \
                patch('auto_release.source',return_value=Path(tmp)):
            base = Path(tmp)
            (base/'projects').mkdir()
            (base/'projects/index.html').write_text('/skilltape/releases/tag/v1.2.3"')
            old = dict(tag='desktop-2026.12.30.1',commit='stable',builder='first')
            flow.save(base/'portable/desktop/baseline.json',{app: old for app in flow.EXTERNAL})
            heads = {repo:'stable' for repo in flow.REPOS}
            heads[flow.PROFILE] = 'second'
            def changes(repo,*args):
                if args[0]=='rev-parse': return 'stable'
                if args[0]=='diff' and repo==flow.PROFILE: return change
                return ''
            published=dict(app='skillsync',repo='skillsync',head='stable',builder='first',
                           tag=old['tag'],previous='older',verified={'tag':old['tag']})
            flow.record(published)
            with patch('auto_release.git',side_effect=changes):
                change='portable/workbench.py'
                queue=flow.plan(heads)
                self.assertEqual(set(queue),{'skillsync'})
                pending=queue['skillsync']
                self.assertNotEqual(flow.folder(pending),flow.folder(published))
                pending['dispatching']=True
                flow.record(pending)
                heads[flow.PROFILE]='third'
                self.assertEqual(flow.plan(heads)['skillsync'],pending)
                change='portable/main.go'
                self.assertEqual(set(flow.plan(heads)),set(flow.EXTERNAL))
                change='README.md'
                self.assertNotIn('shiye-notes',flow.plan(heads))
