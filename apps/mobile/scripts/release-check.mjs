import { readFileSync, existsSync } from 'node:fs';
const app=JSON.parse(readFileSync(new URL('../app.json',import.meta.url),'utf8').replace(/^\uFEFF/,'' )).expo;
const problems=[];
if(!app.ios?.bundleIdentifier)problems.push('Official iOS bundle identifier is not configured.');
if(!process.env.EXPO_PUBLIC_ANDROID_MAPS_API_KEY?.trim())problems.push('Android Maps SDK key is not present in this build environment.');
if(!app.android?.package)problems.push('Official Android package name is not configured.');
if(!app.ios?.infoPlist?.NSCameraUsageDescription||!app.ios?.infoPlist?.NSLocationWhenInUseUsageDescription)problems.push('Native permission descriptions are incomplete.');
if(!existsSync(new URL('../.validation/bundles/metadata.json',import.meta.url)))problems.push('A completed all-platform bundle export has not been recorded.');
const file=new URL('../release-acceptance.json',import.meta.url);
const acceptance=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
for(const check of ['iphoneWorkflows','androidWorkflows','encryptedRecovery','offlineUncertainReceipt','tenantIsolation','serverMigration','reviewConcurrency','dependencyAudit','websiteParity','rramsEmbeddedWorkflows','backgroundConsent','registerExports','signedBridge','webOfflineAndroid','webOfflineIos','nativeOfflineAndroid','nativeOfflineIos','automaticOfflineAndroid','automaticOfflineIos','automaticOfflineWeb','automaticOfflineReconnect']){
 if(!acceptance[check]?.passed||typeof acceptance[check].evidence!=='string'||acceptance[check].evidence.trim().length<10)problems.push('Acceptance evidence missing: '+check);
}
if(problems.length){process.stderr.write('Release is not ready:\n'+problems.map(value=>' - '+value).join('\n')+'\n');process.exitCode=1;}else process.stdout.write('Configured identifiers, bundle artifact and recorded acceptance evidence are present. Signing and store submission remain separate operations.\n');
