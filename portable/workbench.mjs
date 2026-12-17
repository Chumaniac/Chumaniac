// Launch the project's own workbench with an ephemeral loopback port.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const { name } = JSON.parse(await readFile('package.json','utf8'));
const isStudio = name === 'haptic-bridge';
const dataHome = process.platform === 'win32' ? process.env.LOCALAPPDATA : join(homedir(),'.local','share');
if (!dataHome) throw new Error('Cannot find the local data directory.');
// Windows may spell the OS-provided profile path in DOS 8.3 form.
// Leave the product subdirectories untouched for the workbench's own link checks.
const base = process.platform === 'win32' ? await realpath(dataHome) : dataHome;
let instance, address;
if (isStudio) {
  const { createStudio } = await import('./dist/src/studio/server.js');
  instance = await createStudio({ file: join(base,'HapticBridge','studio.json') });
  address = await instance.listen(0);
} else if (name === '@chumanic/skillsync') {
  const { startWorkbench } = await import('./dist/workbench/server.js');
  instance = await startWorkbench({ stateDir:join(base,'skillsync','workspace'),port:0 });
  address = instance.url;
} else throw new Error('Unknown product.');
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(address)) throw new Error('Invalid local address.');
const close = () => instance.close().catch(() => { process.exitCode=1; });
process.once('SIGINT',close);
process.once('SIGTERM',close);
if (process.argv.includes('--check')) {
  try {
    const res = await fetch(address);
    if (!res.ok || !(await res.text()).includes(isStudio?'Haptic Bridge':'SkillSync')) throw new Error('Missing application');
    if (isStudio && !(await fetch(address+'/health')).ok) throw new Error('Studio unavailable');
    console.log('Workbench startup passed');
  } finally { await instance.close(); }
} else {
  console.log(address+'\nKeep this window open. Press Ctrl+C to quit.');
  if (!process.argv.includes('--no-open')) {
    const child = process.platform === 'win32'
    ? spawn(join(process.env.SystemRoot,'System32','rundll32.exe'),['url.dll,FileProtocolHandler',address],{stdio:'ignore'})
    : spawn('xdg-open',[address],{stdio:'ignore'});
    child.once('error',()=>console.log('Open the address above in your browser.'));
    child.unref();
  }
}
