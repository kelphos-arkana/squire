import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest;
try {
  manifest = await readFile(manifestPath, "utf8");
} catch (error) {
  throw new Error(`Could not read generated Android manifest at ${manifestPath}: ${error instanceof Error ? error.message : String(error)}`);
}

const permissions = [
  "android.permission.RECORD_AUDIO",
  "android.permission.MODIFY_AUDIO_SETTINGS",
];
for (const permission of permissions) {
  const declaration = `    <uses-permission android:name="${permission}" />`;
  if (!manifest.includes(`android:name="${permission}"`)) {
    manifest = manifest.replace(/\s*<application\b/, `\n${declaration}\n    <application`);
  }
}

await writeFile(manifestPath, manifest, "utf8");
console.log("Added Android microphone permissions to the generated manifest.");
