# Squire OTA updates

Squire uses Capgo's Capacitor updater for web-layer live updates. This keeps the installed app usable offline: network access is only needed to check for and download a new bundle.

## What can be updated without another APK

- Voice-command phrases, aliases, and matching logic implemented in TypeScript.
- Spanish and English text, translations, and other web UI changes.
- Web-layer bug fixes and assets.

Native Android changes still require a new APK, including new Capacitor plugins, microphone/Android permissions, native speech behavior, and changes to the Android project.

## Cost note

Capgo Cloud is a hosted service, not a permanently free guarantee. Its current pricing offers pay-as-you-go credits from $5 without a monthly subscription, as well as paid plans. Check https://capgo.app/pricing/ before enabling uploads. Squire itself remains free for players; this is only the developer-side update hosting cost. If zero hosting cost is a requirement, use a self-hosted update server instead of Capgo Cloud.

## One-time activation

The updater is part of the native Android shell, so the first OTA-enabled APK must be installed once. After that, compatible web changes can arrive as OTA bundles.

1. Create a Capgo account at https://capgo.app/register.
2. Create/register the Squire app using the existing native app ID: `com.arkanacrafts.squire`. The updater is configured to use the `production` channel.
3. Create a Capgo API key for CI uploads.
4. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**. Name it `CAPGO_API_KEY` and paste the key value. Never commit the key into this repository or the app.
5. Build and install the first APK produced by the **Squire Android APK** workflow. Install it over the existing app if Android accepts the signing certificate; otherwise Android may require a one-time uninstall/reinstall. Back up any character data before uninstalling.
6. Push a web-only change to `main`. The **Squire OTA Update** workflow builds the offline web bundle and uploads a delta bundle to Capgo's `production` channel.

## Release behavior

- Updates are checked/downloaded when the app is online and applied when Squire moves to the background.
- If there is no internet, Capgo is unreachable, or an update fails, Squire continues using its last working local bundle.
- Delta uploads send only changed files where supported.
- The Android APK workflow no longer runs for ordinary `src/**` and `public/**` edits. It remains available for native/configuration changes and manual dispatch.
- Do not send an OTA bundle that requires a native plugin or Android permission not already present in the installed APK.

## Manual OTA release

After `CAPGO_API_KEY` is configured, the workflow can also be started from **GitHub → Actions → Squire OTA Update → Run workflow**. The CLI upload command is:

```bash
npx @capgo/cli@latest bundle upload --channel production --apikey "$CAPGO_API_KEY" --delta
```
