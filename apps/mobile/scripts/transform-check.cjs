const fs=require('node:fs');const path=require('node:path');const babel=require('@babel/core');
const root=path.resolve(__dirname,'..');
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):/\.(ts|tsx|mjs)$/.test(entry.name)&&!entry.name.endsWith('.d.ts')?[path.join(dir,entry.name)]:[]);}
let checked=0;
for(const file of [...files(path.join(root,'src')),...files(path.join(root,'app'))]){
 babel.transformFileSync(file,{babelrc:false,configFile:false,presets:[require.resolve('babel-preset-expo')],caller:{name:'metro',platform:file.includes('.web.')?'web':'ios',isDev:true,isServer:false,supportsStaticESM:true,supportsDynamicImport:true},sourceType:'unambiguous'});checked++;
}
process.stdout.write('Expo Babel transformed '+checked+' source files. This checks syntax/transforms, not Metro dependency graph or native runtime.\n');
