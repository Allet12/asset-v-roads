const fs = require('node:fs/promises');
const path = require('node:path');
const { withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');

// Room instantiates WorkManager's generated database using reflection at startup.
// R8 must retain its class name and zero-argument constructor in release builds.
const rules = `# WorkManager / Room reflective database creation (startup provider).
-keep class androidx.work.impl.WorkDatabase_Impl {
    public <init>();
}
`;
const marker = '// Asset V Roads: WorkManager reflective database constructor';
module.exports = function withWorkManagerKeepRules(config) {
 config = withAppBuildGradle(config, mod => {
  if (mod.modResults.language !== 'groovy') throw new Error('WorkManager keep rules require the Expo Groovy app build.gradle.');
  if (!mod.modResults.contents.includes(marker)) {
   mod.modResults.contents += `\n${marker}\nandroid {\n    buildTypes {\n        release {\n            proguardFiles file('assetv-workmanager.pro')\n        }\n    }\n}\n`;
  }
  return mod;
 });
 return withDangerousMod(config, ['android', async mod => {
  const app = path.join(mod.modRequest.platformProjectRoot, 'app');
  await fs.mkdir(app, { recursive: true });
  await fs.writeFile(path.join(app, 'assetv-workmanager.pro'), rules, 'utf8');
  return mod;
 }]);
};
