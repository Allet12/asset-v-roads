// Read-only extraction from the pinned website checkout; writes only app vendor files.
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),website=process.argv[2]||path.resolve(root,'../../../asset-v-roads-website-latest');
const front=fs.readFileSync(path.join(website,'roads-capture.js'),'utf8');
const source=fs.readFileSync(path.join(website,'supabase/functions/asset-v-api/index.ts'),'utf8');
const match=front.match(/const specificTmh9Items=(\{[^\n]+\});/);
if(!match)throw Error('Verified block/concrete UI catalogue not found');
const items=JSON.parse(match[1]);
const start=source.indexOf('const SPECIAL_TMH9_OBSERVATIONS:'),end=source.indexOf('function validateTmh9RoadContext(',start);
if(start<0||end<start)throw Error('Verified special-surface validator not found');
const section=source.slice(start,end);
const serverCatalogue=JSON.parse(section.match(/const SPECIAL_TMH9_OBSERVATIONS:[^\n]+?=(\{[^\n]+\});/)[1]);
for(const subtype of ['Block pavement','Concrete pavement']){
 const expected=items[subtype].map(([code,label,group,kind,family])=>[code,kind,family||null]);
 if(JSON.stringify(expected)!==JSON.stringify(serverCatalogue[subtype]))throw Error('Website UI/API special-surface catalogues disagree');
}
const compiled=ts.transpileModule(section+'\nexport {validateSpecialSurfaceObservations};',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;
fs.writeFileSync(path.join(root,'src/vendor/special-surface-contract.mjs'),'// Generated from website roads-capture.js and the API special-surface validator. No scoring.\nexport const SPECIAL_SURFACE_ITEMS = '+JSON.stringify(items,null,2)+';\n'+compiled);
console.log('Verified and extracted block/concrete catalogues and validator into the app.');
