import { readdir,readFile,writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { localizeSource } from './localization-transform.mjs';
const root=resolve('src');
const catalogue=JSON.parse(await readFile(resolve(root,'locales/en.json'),'utf8'));
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=resolve(dir,entry.name);if(entry.isDirectory()){await walk(path);}else if(/\.[jt]sx?$/.test(path)){localizeSource(await readFile(path,'utf8'),path,catalogue);}}}
await walk(root);
await writeFile(resolve(root,'locales/en.json'),JSON.stringify(catalogue,null,2)+'\n');
console.log(`English catalogue: ${Object.keys(catalogue).length} keys`);