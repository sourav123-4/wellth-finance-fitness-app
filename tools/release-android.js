#!/usr/bin/env node
/**
 * Builds a signed Android release with a new version number.
 *
 *   node tools/release-android.js            1.1.0 -> 1.1.1, then builds the APK
 *   node tools/release-android.js minor      1.1.0 -> 1.2.0
 *   node tools/release-android.js major      1.1.0 -> 2.0.0
 *   node tools/release-android.js none       keeps the version (rebuild)
 *   add --aab to build the Play Store bundle (app-release.aab) instead of the APK
 *
 * The version name ("1.1.1", shown in Settings and on Play) comes from app.json. The versionCode
 * is set at build time from the clock (plugins/withAppHardening.js), so every build installs as an
 * update without bumping anything by hand.
 *
 * Steps: bump app.json -> `expo prebuild -p android --no-install` (android/ is generated) ->
 * clear stale bundle output -> gradle assembleRelease / bundleRelease -> copy to dist/. If the
 * build fails, the version bump is undone so app.json never claims a version that was not built.
 */
/* global __dirname */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const appJsonPath = path.join(root, 'app.json');

const args = process.argv.slice(2);
const aab = args.includes('--aab');
const level = args.find(a => !a.startsWith('--')) || 'patch';
if (!['patch', 'minor', 'major', 'none'].includes(level)) {
  console.error(`Unknown bump "${level}". Use patch, minor, major or none.`);
  process.exit(1);
}

/** "1.1.0" bumped by `kind`. */
function bump(version, kind) {
  const [maj, min, pat] = version.split('.').map(n => parseInt(n, 10) || 0);
  if (kind === 'major') return `${maj + 1}.0.0`;
  if (kind === 'minor') return `${maj}.${min + 1}.0`;
  if (kind === 'patch') return `${maj}.${min}.${pat + 1}`;
  return `${maj}.${min}.${pat}`;
}

function run(cmd, cmdArgs, cwd = root) {
  console.log(`\n> ${cmd} ${cmdArgs.join(' ')}`);
  execFileSync(cmd, cmdArgs, { cwd, stdio: 'inherit' });
}

const original = fs.readFileSync(appJsonPath, 'utf8');
const appJson = JSON.parse(original);
const from = appJson.expo.version;
const to = bump(from, level);
if (to !== from) {
  appJson.expo.version = to;
  fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);
}
console.log(`Version: ${from}${to !== from ? ` -> ${to}` : ' (unchanged)'}`);

try {
  run('npx', ['expo', 'prebuild', '-p', 'android', '--no-install']);
  // Old bundle output can be reused by Gradle and ship yesterday's JavaScript.
  for (const dir of ['android/app/build/generated/res/react/release', 'android/app/build/generated/assets/react/release']) {
    fs.rmSync(path.join(root, dir), { recursive: true, force: true });
  }
  run('./gradlew', [aab ? 'bundleRelease' : 'assembleRelease', '-q', '--console=plain'], path.join(root, 'android'));
} catch (error) {
  if (to !== from) {
    fs.writeFileSync(appJsonPath, original);
    console.error(`\nBuild failed; app.json is back at ${from}.`);
  }
  process.exit(typeof error.status === 'number' ? error.status : 1);
}

const out = aab ? 'android/app/build/outputs/bundle/release/app-release.aab' : 'android/app/build/outputs/apk/release/app-release.apk';
// Prebuild may clear android/ (it is generated), taking earlier builds with it, so each build is
// also kept in dist/ (git-ignored) under its version.
const kept = path.join('dist', `wellth-${to}.${aab ? 'aab' : 'apk'}`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.copyFileSync(path.join(root, out), path.join(root, kept));
console.log(`\nBuilt version ${to}: ${out}\nCopy kept at ${kept}`);
