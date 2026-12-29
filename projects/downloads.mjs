// The download guide and the project chooser must refer to the same published files.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const guide = readFileSync(new URL('downloads.md', import.meta.url), 'utf8');
const gallery = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const downloads = [...guide.matchAll(/href="(https:\/\/github\.com\/Chumaniac\/[\w-]+\/releases\/download\/[\w.-]+\/[\w.-]+)"/g)]
  .map(match => match[1]);
const files = {};
const assigned = [];
const baseline = JSON.parse(readFileSync(new URL('../portable/desktop/baseline.json', import.meta.url)));
const specs = JSON.parse(readFileSync(new URL('../portable/versions.json', import.meta.url)));
const targets = /class="download" href="https:\/\/github\.com\/Chumaniac\/([\w-]+)\/releases\/tag\/([\w.-]+)"(?: data-project="([\w-]+)")?/g;
for (const [, repository, release, product] of gallery.matchAll(targets)) {
  const repo = product || repository;
  const prefix = 'https://github.com/Chumaniac/' + repository + '/releases/download/' + release + '/';
  assert.ok(guide.includes('https://github.com/Chumaniac/' + repository + '/releases/tag/' + release + '"'),
    repo + ' release notes must match the downloads');
  const links = downloads.filter(url => url.startsWith(prefix));
  if (product || Object.hasOwn(specs, repo)) {
    const record = baseline[repo];
    if (product) assert.equal(repository, 'Chumaniac');
    else {
      const { published, candidate } = specs[repo][1];
      assert.match(published, /^[0-9a-f]{40}$/);
      if (candidate !== undefined) assert.match(candidate, /^[0-9a-f]{40}$/);
      assert.equal(record.commit, published);
    }
    assert.equal(record.repository ?? repo, repository);
    assert.equal(release, record.tag);
    const expected = [...Object.keys(record.files), specs[repo][0] + '-macos-arm64.zip'];
    if (repo === 'ordarc-experience-shell') expected.push('Ordarc-web-guide.zip');
    assert.deepEqual(links.map(l => l.split('/').at(-1)).sort(), expected.sort(), repo + ' packages differ');
  } else if (repo === 'skilltape') {
    // SkillTape ships three desktop applications and four separate CLI archives.
    assert.match(release, /^v\d+\.\d+\.\d+$/);
    const expected = [
      `skilltape-app-${release}-x86_64-pc-windows-msvc.zip`,
      `skilltape-app-${release}-x86_64-unknown-linux-gnu.deb`,
      `skilltape-app-${release}-aarch64-apple-darwin.zip`,
      `skilltape-${release}-aarch64-apple-darwin.tar.gz`,
      `skilltape-${release}-x86_64-apple-darwin.tar.gz`,
      `skilltape-${release}-x86_64-pc-windows-msvc.zip`,
      `skilltape-${release}-x86_64-unknown-linux-gnu.tar.gz`
    ];
    assert.deepEqual(links.map(url => url.slice(prefix.length)).sort(), expected.sort(), 'SkillTape packages differ');
  }
  assigned.push(...links);
  assert.ok(!Object.hasOwn(files, repo), repo + ' appears twice in the project chooser');
  assert.equal(new Set(links).size, links.length, repo + ' has duplicate downloads');
  assert.equal(new Set(links.map(url => url.split('/').at(-2))).size, 1, repo + ' should have one release');
  const platforms = {};
  for (const url of links) {
    const name = url.split('/').at(-1);
    const platform = name.includes('windows') ? 'Windows' : name.includes('linux') ? 'Linux'
      : /macos|apple-darwin/.test(name) ? 'Mac' : name.endsWith('-web-guide.zip') ? '浏览器' : null;
    assert(platform, name);
    const edition = name.includes('-workbench-') ? '工作台'
      : name.includes('-offline-') ? '离线版'
      : platform === '浏览器' ? '网页包'
      : name.startsWith('skilltape-app-') && platform === 'Windows' ? '桌面版 · ZIP'
      : name.startsWith('skilltape-app-') && platform === 'Linux' ? '桌面版 · DEB'
      : platform !== 'Mac' ? '命令行 · x64'
      : name.endsWith('.zip') ? '桌面版 · Apple 芯片'
      : name.includes('aarch64') ? '命令行 · Apple 芯片' : '命令行 · Intel';
    (platforms[platform] ??= []).push({edition, url});
  }
  for (const os of ['Windows', 'Mac', 'Linux']) assert(platforms[os]?.length, repo + ' missing ' + os);
  if (repo === 'skilltape') {
    for (const [os, choices] of Object.entries(platforms)) {
      assert.equal(choices.filter(item => item.url.includes('/skilltape-app-')).length, 1, os + ' desktop app');
      choices.sort((a, b) => Number(b.url.includes('/skilltape-app-')) - Number(a.url.includes('/skilltape-app-')));
    }
  }
  files[repo] = platforms;
}
assert.ok(downloads.length, 'No desktop downloads found in the download guide');
assert.deepEqual(assigned.sort(), downloads.sort(), 'Every download must belong to exactly one product');
for (const repo of Object.keys(specs)) {
  assert.ok(files[repo], repo + ' missing from the gallery');
}
console.log(JSON.stringify(files));
