from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from build import SPECS, fetch, revision, source_url
from release import PRODUCTS, inventory, packages, sha256, validate_receipt


class Distribution(unittest.TestCase):
    def test_candidate_preserves_published_source(self):
        pin = {'published': 'a' * 40}
        with patch.dict(SPECS, {'sample': ['Sample', pin]}):
            self.assertEqual(revision('sample'), 'a' * 40)
            pin['candidate'] = 'b' * 40
            self.assertEqual(revision('sample'), 'b' * 40)
            self.assertEqual(pin['published'], 'a' * 40)

    def test_sources(self):
        self.assertEqual({key for key, row in SPECS.items() if row[1] == 'workspace'}, set(PRODUCTS))
        for key in PRODUCTS:
            commit = revision(key)
            self.assertRegex(commit, '^[0-9a-f]{40}$')
            self.assertTrue(source_url(key, commit).endswith('/Chumaniac/tree/' + commit + '/projects/' + key))
            with TemporaryDirectory() as tmp, patch('build.run') as run:
                src = fetch(Path(tmp), key, commit)
                self.assertTrue((src / 'desktop' / 'build_app.py').is_file())
                self.assertTrue((src / 'LICENSE').is_file())
                self.assertFalse((src / 'projects').exists())
                self.assertFalse((src / '.env').exists())
                self.assertFalse(any('fetch' in call.args for call in run.call_args_list))

    def test_wrong_commit_and_changed_archive(self):
        with TemporaryDirectory() as tmp:
            f = Path(tmp) / 'app.zip'
            f.write_bytes(b'archive')
            receipt = dict(archive=f.name, commit='a', processExited=True, interactions='passed', sha256=sha256(f))
            validate_receipt(f, receipt, 'a')
            with self.assertRaises(ValueError):
                validate_receipt(f, receipt, 'b')
            f.write_bytes(b'different')
            with self.assertRaises(ValueError):
                validate_receipt(f, receipt, 'a')

    def test_complete_and_exclusive(self):
        for key in PRODUCTS:
            with TemporaryDirectory() as tmp:
                out = Path(tmp)
                for name in packages(key):
                    (out / name).write_bytes(b'sample')
                with self.assertRaises(ValueError):
                    inventory(key, out)
                (out / (SPECS[key][0] + '-macos-arm64.zip')).touch()
                if key == 'ordarc-experience-shell':
                    (out / 'Ordarc-web-guide.zip').touch()
                (out / 'local.log').touch()
                with self.assertRaises(ValueError):
                    inventory(key, out)
                (out / 'local.log').unlink()
                expected = {'ordarc-experience-shell': 5, 'haptic-bridge-app': 6}.get(key, 4)
                self.assertEqual(len(inventory(key, out)), expected)
