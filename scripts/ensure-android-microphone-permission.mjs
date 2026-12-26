import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest = await readFile(manifestPath, "utf8");

const permission = '<uses-permission android:name="android.permission.RECORD_AUDIO" />';
if (!manifest.includes(permission)) {
  const applicationTag = manifest.indexOf("<application");
  if (applicationTag === -1) {
    throw new Error("AndroidManifest.xml does not contain an <application> element.");
  }
  manifest = manifest.slice(0, applicationTag) + `  ${permission}\n    ` + manifest.slice(applicationTag);
  await writeFile(manifestPath, manifest, "utf8");
  console.log("Added Android RECORD_AUDIO permission.");
} else {
  console.log("Android RECORD_AUDIO permission is already declared.");
}
