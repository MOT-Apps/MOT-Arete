# MOT Arete

MOT Arete is an all-in-one health app that runs in your phone's or computer's web browser and works offline once it has loaded. Arete is the Greek word for excellence. Version 1.1.0.

## What's in it
- **Splash**: a short Arete / by MOT opening, then the profile list, or straight to the saved profile's home if you ticked “Stay on this profile”.
- **Home**: the heading **Arete: Excellence of Body and Mind** (Title Case), your name (tap it to switch profile), an optional Stoic quote (the line itself in sentence case, with the author and source underneath, and no “Daily Stoic” title), and tiles for each section.
- **Workout**: routines, logging sets, rest timer, history and personal records, exercise library, kit list, plates and warm-up helper. Starter routines are optional and generic.
- **Me**: your **Profile** (name and date of birth are required; height, weight, waist, resting heart rate, activity level and goal are optional and skippable) above **Stats** (blood pressure, body measurements, workout volume and frequency by week, a weekly review, and Zone 2). Age comes from the date of birth. If age (and resting heart rate, if you entered one) are present, a simple Zone 2 heart-rate hint is offered. The same profile model is used for everyone on the device.
- **Breathe, Meditate, Sleep**: shown as “Coming soon”, and can be hidden per profile under Settings › Features.
- **Settings**: Switch profile / Log out, **My Details** (optional first name, last name, phone and email, stored only on this device), **Security**, **Features**, backup and import, and delete-everything.

## Profiles on this device
There is no account and no sign-in. Several people can use MOT Arete on the same device, each with their own data. You create a profile with a name and a date of birth. There is one Date of birth box everywhere, always shown as dd/mm/yy. Type the six digits and the slashes are added as you go. When that date is used as the default profile code, it is the same six digits with no slashes (ddmmyy); a code you choose later is also six digits. Tick **Stay on this profile** if this device is mostly used by one person.

To open a profile you enter its date of birth, unless that person has set a 6-digit code under Settings › Security. A code you choose is stored only as a salted SHA-256 hash on this device. The digits themselves are never saved. **Reset code** sets the code back to that profile’s date of birth, and is guarded by a **device admin PIN** that is chosen when the first profile is created on this device (also stored only as a salted hash, not hard-coded). Reset by email is not available in this build, because it would need a server.

Existing MOT Arete data from an earlier single-user version (`motarete.v1`) is kept and attached to the first profile you create on this device. If you used MOT Gym before, MOT Arete can copy that data in the same way — but only when both apps are opened in the same browser on the same site (the same origin). The published gym app is at `mix-jkm.github.io` and MOT Arete will be at `mot-apps.github.io`, which are different sites, so that automatic copy will not run there. Move your data with a backup: in MOT Gym open Settings, export a backup, then in MOT Arete create or open a profile and import that file. (If you ever open both apps on the same test site in the same browser, the automatic copy still works and leaves the old copy alone.)

## Settings › Features
Each profile has its own on/off switches, including Shared device mode (the profile list is shown every launch and “Stay on this profile” is not used; the profile can auto-lock after a set number of minutes of no use), the Daily Stoic line, the Breathe / Meditate / Sleep tiles, the Zone 2 weekly target, and the Home Screen and backup reminders. New switches can be added to the feature list in the app code.

After you have some real data, the home screen will gently suggest a backup until you make one or dismiss the reminder. Until the app is installed, it will also suggest Add to Home Screen.

## Your data stays on your device
There is no account, no sign-in, no tracking and no server. Everything you enter is saved in this browser on this device only, separately for each profile. Nothing is sent anywhere. The app only loads its own files.

## How to back up (please do this regularly)
1. Open **Settings** (the cog at the top right of the home screen).
2. Tap **Back up / send to iMac**. On an iPhone choose **AirDrop** or **Save to Files**.
3. To restore or move to another device, open or create a profile, then open **Settings › Import a backup file** and pick that file. Import merges into the open profile, so nothing is deleted.

The backup is a plain `.json` file in the `jkm-gymlog` format, which is also how MOT Gym and older Gym Log backups were saved, so those import too. A backup can include a hashed profile code, never the digits. The device admin PIN stays on the device it was created on. Browsers can clear stored data if a device is short of space, so keep a backup file somewhere safe.

## Install on a phone or computer
- **iPhone/iPad**: open the link in Safari, tap Share, then **Add to Home Screen**.
- **Mac**: in Safari choose File, then **Add to Dock**.

## For whoever hosts it
It is plain HTML, CSS and JavaScript with no build step. Upload the folder contents as they are to any static HTTPS host, in a sub-folder such as `/mot-arete/` (all paths are relative). Files: `index.html`, `styles.css`, `app.js`, `quotes.js`, `sw.js`, `manifest.json`, `icons/`. When you change a file, change the cache name (`mot-arete-v1.1.0`) in `sw.js` so devices pick up the update. `make_icons.py` redraws the icons.

To try it locally: `python3 -m http.server 8765`, then open `http://localhost:8765`.

## Quote credits
Public-domain translations: Marcus Aurelius, *Meditations*, George Long (1862); Epictetus, *Enchiridion* and *Discourses*, George Long (1877). Both are in the public domain in the UK and the US.

## Not medical advice
The blood-pressure and Zone 2 figures, including the Zone 2 hint from age and resting heart rate, are for your own record keeping. They are not medical advice.

## Phase 2: cloud accounts
This version is deliberately local only. A later “cloud accounts” phase would be needed for a central users database, sign-in on more than one device, live sync, and email-based self-reset of a code. That work is not built here (see the `TODO(Phase 2)` stub on the Security screen). Two realistic options on a free tier:

- **Firebase** (Authentication + Cloud Firestore or Realtime Database, optional Cloud Functions). You would add a Firebase project, an email/password or magic-link sign-in, security rules so each user can only read and write their own profile data, a Functions endpoint for “reset my code” that sends a time-limited email link, and a client-side sync layer that merges the on-device profile with the cloud copy and still works offline. Hosting can stay on GitHub Pages, or move to Firebase Hosting.
- **Supabase** (Auth + Postgres + Edge Functions). You would add a Supabase project, email sign-in, row-level security on tables for profiles and their health data, an Edge Function for the reset email, and the same offline-first sync on the device. The free tier includes auth and a database; custom SMTP may be needed for branded reset mail.

Either option needs a privacy policy, a way to export or delete a cloud account, careful handling of dates of birth and health data, and a clear rule that PINs and admin PINs stay hashed (and preferably are never sent to the server). Until then, backups remain the way to move data between devices.
