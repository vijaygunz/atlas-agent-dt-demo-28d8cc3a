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
 const unexpected=Object.keys(entries).filter(key=>!Object.hasOwn(english,key));
 console.log(`${language}: ${missing.length} missing${language==='en'?'':' (English fallback active)'}, ${unexpected.length} unknown`);
 if(process.argv.includes('--list'))missing.forEach(key=>console.log(`  ${key}`));
 if(language==='en'||files.includes(file))count+=missing.length+unexpected.length;
}
process.exitCode=count?1:0;