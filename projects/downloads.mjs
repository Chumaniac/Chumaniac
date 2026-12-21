// The profile and the project chooser must refer to the same published files.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const gallery = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const downloads = [...readme.matchAll(/href="(https:\/\/github\.com\/Chumaniac\/[\w-]+\/releases\/download\/[\w.-]+\/[\w.-]+)"/g)]
  .map(match => match[1]);
const files = {};
for (const [, repo] of gallery.matchAll(/class="download" href="https:\/\/github\.com\/Chumaniac\/([\w-]+)\/releases\/latest"/g)) {
  const prefix = 'https://github.com/Chumaniac/' + repo + '/releases/download/';
  const links = downloads.filter(url => url.startsWith(prefix));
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
      : platform !== 'Mac' ? '本机控制台'
      : name.endsWith('.zip') ? '桌面版 · Apple 芯片'
      : name.includes('aarch64') ? '命令行 · Apple 芯片' : '命令行 · Intel';
    (platforms[platform] ??= []).push({edition, url});
  }
  for (const os of ['Windows', 'Mac', 'Linux']) assert(platforms[os]?.length, repo + ' missing ' + os);
  files[repo] = platforms;
}
const listed = downloads.map(url => new URL(url).pathname.split('/')[2]);
assert.ok(listed.length, 'No desktop downloads found in the profile');
assert.deepEqual(Object.keys(files).sort(), [...new Set(listed)].sort(),
  'The project chooser should include every desktop app in the profile');
console.log(JSON.stringify(files));
