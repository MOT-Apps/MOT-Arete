# MOT Arete

MOT Arete is an all-in-one health app that runs in your phone's or computer's web browser and works offline once it has loaded. Arete is the Greek word for excellence.

## What's in it
- **Home**: tiles for each section, plus an optional **Daily Stoic line** (one short quote a day from Marcus Aurelius or Epictetus, with its source). You can switch it off in Settings.
- **Workout**: routines, logging sets, rest timer, history and personal records, exercise library, kit list, plates and warm-up helper. Starter routines are optional and generic.
- **Stats**: blood pressure (add readings, or import an Omron Connect or simple CSV report), body measurements, workout volume and frequency by week, a weekly review, and Zone 2 settings and minutes. It pulls together data from every section.
- **Breathe, Meditate, Sleep**: shown as "Coming soon".
- **Settings**: your name (optional), the Stoic line switch, backup and import, and delete-everything.

## Your data stays on your device
There is no account, no sign-in, no tracking and no server. Everything you enter is saved in this browser on this device only. Nothing is sent anywhere. The app only loads its own files.

If you used MOT Gym before, MOT Arete can copy that data in automatically — but only when both apps are opened in the same browser on the same site (the same origin). The published gym app is at `mix-jkm.github.io` and MOT Arete will be at `mot-apps.github.io`, which are different sites, so that automatic copy will not run there. Move your data with a backup: in MOT Gym open Settings, export a backup, then in MOT Arete open Settings and import that file. (If you ever open both apps on the same test site in the same browser, the automatic copy still works and leaves the old copy alone.)

## How to back up (please do this regularly)
1. Open **Settings** (the cog at the top right of the home screen).
2. Tap **Back up / send to iMac**. On an iPhone choose **AirDrop** or **Save to Files**.
3. To restore or move to another device, open **Settings › Import a backup file** and pick that file. Import merges, so nothing is deleted.

The backup is a plain `.json` file in the `jkm-gymlog` format, which is also how MOT Gym and older Gym Log backups were saved, so those import too. Browsers can clear stored data if a device is short of space, so keep a backup file somewhere safe.

## Install on a phone or computer
- **iPhone/iPad**: open the link in Safari, tap Share, then **Add to Home Screen**.
- **Mac**: in Safari choose File, then **Add to Dock**.

## For whoever hosts it
It is plain HTML, CSS and JavaScript with no build step. Upload the folder contents as they are to any static HTTPS host, in a sub-folder such as `/mot-arete/` (all paths are relative). Files: `index.html`, `styles.css`, `app.js`, `quotes.js`, `sw.js`, `manifest.json`, `icons/`. When you change a file, change the cache name (`mot-arete-v1.0.1`) in `sw.js` so devices pick up the update. `make_icons.py` redraws the icons.

To try it locally: `python3 -m http.server 8765`, then open `http://localhost:8765`.

## Quote credits
Public-domain translations: Marcus Aurelius, *Meditations*, George Long (1862); Epictetus, *Enchiridion* and *Discourses*, George Long (1877). Both are in the public domain in the UK and the US.

## Not medical advice
The blood-pressure and Zone 2 figures are for your own record keeping. They are not medical advice.
