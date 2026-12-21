import {readFile,writeFile} from 'node:fs/promises';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const options={absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),bundle:true,minify:true,target:['es2022'],legalComments:'linked'};
await build({...options,entryPoints:['src/app.js'],external:['./charts.js?v=35'],outfile:'app.js'});
await build({...options,entryPoints:['src/charts.js'],format:'esm',outfile:'charts.js'});

const legalFile=new URL('./charts.js.LEGAL.txt',import.meta.url);
await writeFile(legalFile,(await readFile(legalFile,'utf8')).replace(/[ \t]+$/gm,''));
