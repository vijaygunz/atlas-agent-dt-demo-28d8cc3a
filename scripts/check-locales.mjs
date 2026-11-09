import { readFile,readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const directory=resolve('src/locales');
const english=JSON.parse(await readFile(resolve(directory,'en.json'),'utf8'));
const config=await readFile(resolve(directory,'config.ts'),'utf8');
const languages=[...config.matchAll(/code: '([^']+)'/g)].map(match=>match[1]);
const files=await readdir(directory);
let count=0;
for(const language of languages){
 const file=`${language}.json`;
 const entries=files.includes(file)?JSON.parse(await readFile(resolve(directory,file),'utf8')):{};
 const missing=Object.keys(english).filter(key=>!Object.hasOwn(entries,key));
 const unexpected=Object.keys(entries).filter(key=>key!=='_meta'&&!Object.hasOwn(english,key));
 const tokens=value=>(String(value).match(/\{\{[^}]+\}\}/g)??[]).sort().join('|');
 const invalid=Object.keys(english).filter(key=>Object.hasOwn(entries,key)&&(typeof entries[key]!=='string'||!entries[key].trim()||tokens(entries[key])!==tokens(english[key])||/&(?:[a-z][a-z0-9]+|#(?:\d+|x[\da-f]+));/i.test(entries[key])));
 console.log(`${language}: ${missing.length} missing${!files.includes(file)?' (English fallback active)':''}, ${unexpected.length} unknown, ${invalid.length} invalid${entries._meta?`, ${entries._meta.status}`:''}`);
 if(process.argv.includes('--list'))missing.forEach(key=>console.log(`  ${key}`));
 invalid.forEach(key=>console.log(`  Invalid value, placeholders or encoded HTML: ${key}`));
 count+=missing.length+unexpected.length+invalid.length;
}
process.exitCode=count?1:0;