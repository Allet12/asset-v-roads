import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
const require=createRequire(import.meta.url);
const plugin=require('../plugins/with-workmanager-keep-rules.js');
test('Expo Android mods retain the reflected WorkManager constructor and preserve Gradle config',async()=>{
 const dir=await mkdtemp(path.join(tmpdir(),'assetv-workmanager-'));
 try {
  const config=plugin({name:'Test',slug:'test'});
  const original='android { buildTypes { release { minifyEnabled true } } }\n';
  const gradle=await config.mods.android.appBuildGradle({...config,modRequest:{},modResults:{language:'groovy',contents:original}});
  assert.ok(gradle.modResults.contents.startsWith(original));
  assert.match(gradle.modResults.contents,/proguardFiles file\('assetv-workmanager.pro'\)/);
  const again=await config.mods.android.appBuildGradle(gradle);
  assert.equal(again.modResults.contents,gradle.modResults.contents);
  await config.mods.android.dangerous({...config,modRequest:{platformProjectRoot:dir}});
  const rules=await readFile(path.join(dir,'app','assetv-workmanager.pro'),'utf8');
  assert.match(rules,/-keep class androidx\.work\.impl\.WorkDatabase_Impl\s*\{\s*public <init>\(\);/);
  assert.doesNotMatch(rules,/androidx\.\*\*|dontoptimize|dontshrink/);
 } finally {
  if(path.dirname(dir)!==path.resolve(tmpdir())||!path.basename(dir).startsWith('assetv-workmanager-'))throw new Error('Unexpected test directory');
  await rm(dir,{recursive:true,force:true});
 }
});
