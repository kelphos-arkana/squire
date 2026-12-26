import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest = await readFile(manifestPath, "utf8");

const requiredPermissions = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
];
for (const permissionName of requiredPermissions) {
  const permission = `<uses-permission android:name="${permissionName}" />`;
  if (!manifest.includes(permission)) {
    const applicationTag = manifest.indexOf("<application");
    if (applicationTag === -1) throw new Error("AndroidManifest.xml does not contain an <application> element.");
    manifest = manifest.slice(0, applicationTag) + `  ${permission}\n    ` + manifest.slice(applicationTag);
  }
}

// Android 11+ package visibility: allow Android to discover speech and TTS services.
const queriesStart = manifest.indexOf("<queries>");
const queriesEnd = manifest.indexOf("</queries>");
if (queriesStart !== -1 && queriesEnd !== -1) {
  let queries = manifest.slice(queriesStart, queriesEnd + "</queries>".length);
  if (!queries.includes("android.speech.RecognitionService")) {
    queries = queries.replace("</queries>", `    <intent><action android:name="android.speech.RecognitionService" /></intent>\n  </queries>`);
  }
  if (!queries.includes("android.intent.action.TTS_SERVICE")) {
    queries = queries.replace("</queries>", `    <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>\n  </queries>`);
  }
  manifest = manifest.slice(0, queriesStart) + queries + manifest.slice(queriesEnd + "</queries>".length);
} else {
  const applicationTag = manifest.indexOf("<application");
  if (applicationTag === -1) throw new Error("AndroidManifest.xml does not contain an <application> element.");
  const queries = `<queries>
    <intent><action android:name="android.speech.RecognitionService" /></intent>
    <intent><action android:name="android.intent.action.TTS_SERVICE" /></intent>
  </queries>
  `;
  manifest = manifest.slice(0, applicationTag) + queries + manifest.slice(applicationTag);
}

await writeFile(manifestPath, manifest, "utf8");
console.log("Verified Android microphone permissions and speech-recognition package visibility.");
