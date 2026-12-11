// ============================================================================
// Source: scripts/check-android-permissions.mjs
// Version: 0.1.0 — 2026-12-11
// Why: The Android app's promise is the extension's: no network, nothing it
//      does not need. A library or a Capacitor plugin can add a permission to
//      the merged manifest without anyone editing AndroidManifest.xml, so the
//      BUILT file is read and its permissions must equal the list below —
//      exactly. A new one fails, and so does a missing one (losing
//      RECEIVE_BOOT_COMPLETED would quietly stop the widgets' day rolling over
//      after a reboot). INTERNET and both exact-alarm permissions are named
//      separately so the failure says why they are forbidden.
// Env / Deps: Arguments are .apk and/or .aab files (default: the debug APK).
//      An APK is read with `aapt2 dump permissions` — $AAPT2, or the newest
//      build-tools under $ANDROID_HOME / $ANDROID_SDK_ROOT / ~/Library/Android/sdk.
//      An AAB's base manifest is read with `bundletool dump manifest` —
//      $BUNDLETOOL_JAR (run with java) or `bundletool` on the PATH.
//      Exits 1 with a list of failures; prints OK otherwise.
// ============================================================================

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const APP = 'im.taghv.app';

// Today's exact set (versionCode 8). The DYNAMIC_RECEIVER one is not ours to
// choose: androidx.core declares and requests it for receivers registered at
// runtime with RECEIVER_NOT_EXPORTED, and it is signature-level, so no other
// app can hold it. Change this list only together with the reason in the commit.
const ALLOWED_USES = [
  'android.permission.RECEIVE_BOOT_COMPLETED',
  `${APP}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`,
];
const ALLOWED_DECLARED = [`${APP}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`];

const FORBIDDEN = {
  'android.permission.INTERNET': 'the app makes no network request; the system enforces it only while this is absent',
  'android.permission.SCHEDULE_EXACT_ALARM': 'the midnight alarm is inexact by design; Play reviews exact alarms',
  'android.permission.USE_EXACT_ALARM': 'Play reserves it for alarm clocks and calendars that notify',
};

const files = process.argv.length > 2
  ? process.argv.slice(2).map((file) => resolve(file))
  : [join(root, 'mobile/android/app/app/build/outputs/apk/debug/app-debug.apk')];

const failures = [];

function findAapt2() {
  if (process.env.AAPT2) return process.env.AAPT2;
  const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? join(homedir(), 'Library/Android/sdk');
  const tools = join(sdk, 'build-tools');
  if (!existsSync(tools)) throw new Error(`no build-tools under ${sdk}; set AAPT2 or ANDROID_HOME`);
  // Highest version first; build-tools folder names are dotted numbers.
  const versions = readdirSync(tools)
    .filter((name) => existsSync(join(tools, name, 'aapt2')))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
  if (!versions.length) throw new Error(`no aapt2 in ${tools}`);
  return join(tools, versions[0], 'aapt2');
}

// Returns { uses: string[], declared: string[] } for one APK.
function readApk(file) {
  const out = execFileSync(findAapt2(), ['dump', 'permissions', file], { encoding: 'utf8' });
  const uses = [];
  const declared = [];
  for (const line of out.split('\n')) {
    // `uses-permission:` and `uses-permission-sdk-23:` both grant; both count.
    const use = line.match(/^uses-permission(?:-sdk-23)?: name='([^']+)'/);
    if (use) uses.push(use[1]);
    const own = line.match(/^permission: (\S+)/);
    if (own) declared.push(own[1]);
  }
  return { uses, declared };
}

// Same, for an AAB's base module manifest (aapt2 cannot read the proto format).
function readAab(file) {
  const run = (xpath) => {
    const args = ['dump', 'manifest', '--bundle', file, '--xpath', xpath];
    const out = process.env.BUNDLETOOL_JAR
      ? execFileSync('java', ['-jar', process.env.BUNDLETOOL_JAR, ...args], { encoding: 'utf8' })
      : execFileSync('bundletool', args, { encoding: 'utf8' });
    return out.split('\n').map((line) => line.trim()).filter(Boolean);
  };
  return {
    uses: [
      ...run('/manifest/uses-permission/@android:name'),
      ...run('/manifest/uses-permission-sdk-23/@android:name'),
    ],
    declared: run('/manifest/permission/@android:name'),
  };
}

function compare(file, label, found, allowed) {
  for (const name of found) {
    if (FORBIDDEN[name]) failures.push(`${file}: ${name} is forbidden — ${FORBIDDEN[name]}`);
    else if (!allowed.includes(name)) failures.push(`${file}: ${label} ${name} is not in the allow-list`);
  }
  for (const name of allowed) {
    if (!found.includes(name)) failures.push(`${file}: ${label} ${name} is missing`);
  }
}

for (const file of files) {
  if (!existsSync(file)) {
    failures.push(`${file}: not found — build it first`);
    continue;
  }
  let read;
  try {
    read = file.endsWith('.aab') ? readAab(file) : readApk(file);
  } catch (error) {
    failures.push(`${file}: could not be read — ${error.message.split('\n')[0]}`);
    continue;
  }
  compare(file, 'uses-permission', read.uses, ALLOWED_USES);
  compare(file, 'permission', read.declared, ALLOWED_DECLARED);
  console.log(`${file}\n  uses: ${read.uses.join(', ') || '(none)'}\n  declares: ${read.declared.join(', ') || '(none)'}`);
}

if (failures.length) {
  console.error(`Android permission check FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log('Android permission check OK');
