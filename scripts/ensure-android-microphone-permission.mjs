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

// Android 11+ package visibility: allow Android to discover speech recognition services.
const recognitionQuery = `<queries>
    <intent>
      <action android:name="android.speech.RecognitionService" />
    </intent>
  </queries>`;
if (!manifest.includes("android.speech.RecognitionService") || !manifest.includes("android.intent.action.TTS_SERVICE")) {
  const applicationTag = manifest.indexOf("<application");
  if (applicationTag === -1) throw new Error("AndroidManifest.xml does not contain an <application> element.");
  manifest = manifest.slice(0, applicationTag) + recognitionQuery + "\n  " + manifest.slice(applicationTag);
}

await writeFile(manifestPath, manifest, "utf8");
console.log("Verified Android microphone permissions and speech-recognition package visibility.");
