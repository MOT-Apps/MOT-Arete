# MOT Arete for iPhone and Android

This folder is a first test of MOT Arete as an installable phone app. Version 1.3.7, the same as the website.

The website on `main` is unchanged. This app does not replace it.

## What you get

Open the app and you get the same Arete you already use in the browser: the full-width Me tile (your first name, opening Profile and Stats), then Breathe, Meditate, Nutrition, Sleep, Stretch and Workout in A–Z order, plus the shared Equipment Library and Exercise Library (My Equipment / My Exercises, on/off switches, and parent items such as Dumbbells that open into separate weights). There are no gyms or gym presets.

## How it is built

The phone app is a thin frame around the live website at:

https://mot-apps.github.io/MOT-Arete/

(That address is case-sensitive. `https://mot-apps.github.io/mot-arete` is a 404.)

The frame is `src/screens/arete-shell.tsx`. That is the only custom phone code. It loads the website full screen, keeps you on the Arete site, tells the page it is installed (so “Add to Home Screen” stays hidden), and pads for the notch. `src/screens/arete-shell.web.tsx` is the same screen for a computer browser, because the phone WebView package does not run there. `src/screens/arete-url.ts` holds the website address.

Why a frame, and not a rewrite in React Native: Arete is one large plain-JavaScript website. A native rewrite would be a second copy of every screen, and the two would drift apart the moment the website changed. A frame keeps one source of truth (the site on `main`) and looks the same, which is what a first test needs. The trade-off is below, under “What does not work yet”.

## Run it on your phone with Expo Go (free)

1. Install [Expo Go](https://expo.dev/go) from the App Store or Play Store.
2. On a computer, in this folder:

   ```bash
   npm install
   npx expo start
   ```

3. Scan the QR code with the iPhone camera (or with Expo Go on Android). The phone and the computer need to be on the same network.

Expo account for later store builds: organisation `mix-apps` (Expo username `mix-jkm`). That owner is already set in `app.json`. You do not need to be logged in to try the app in Expo Go.

`npx expo start --web` opens the same screen in a desktop browser. `npx expo export` writes a static web build into `dist/`.

## What does not work yet

- **Offline is not guaranteed.** The website itself works offline after one load in Safari. Inside this shell, that depends on the phone’s web view, which does not always run the service worker. Treat the first open as needing a connection. After that, what you have typed stays on the phone, in that web view, until the app is deleted.
- **Backups.** “Back up / send to iMac” uses the share sheet. That sheet is less reliable in a web view than in Safari. If AirDrop or Save to Files does not appear, use Settings, then “Copy backup to clipboard”, and paste it into a note. Importing a file may also need a later native file picker.
- **The app is the website.** It needs GitHub Pages to be up. It is not a separate copy of the files, so a Pages outage means the app cannot load.
- **No store listing yet.** Expo Go is the way to install this test. An App Store or Play Store build is a later step (below) and was not run here.
- **“Development” builds** in `eas.json` expect the `expo-dev-client` package, which is not installed. Expo Go is enough until you want that profile.

## A first EAS build later (do not run this until you mean to)

Nothing below was run for this test. Cloud builds use your Expo plan’s free allowance and, past that, cost money. Check https://expo.dev/pricing before you start. These commands do not submit the app to Apple or Google.

From this folder, logged in as `mix-jkm`:

```bash
npm install -g eas-cli
eas login
eas init
```

`eas init` links this folder to an Expo project under `mix-apps` and writes a project id into `app.json`. That step is free. Say yes when it asks to create the project, and keep the owner as `mix-apps`.

Then an Android install file (an APK you can sideload, not a Play Store listing):

```bash
eas build -p android --profile preview
```

When it finishes, open the build page on the Android phone and install the APK. EAS will ask to create an Android keystore the first time. Let it. That keystore is free and stays on Expo’s servers.

An iPhone build you can install outside the App Store needs a paid Apple Developer membership. With that:

```bash
eas build -p ios --profile preview
```

EAS will ask you to register the iPhone and to sign in to Apple. Until you have that membership, keep using Expo Go.

A store build, still without sending it to review:

```bash
eas build -p android --profile production
eas build -p ios --profile production
```

Sending it to TestFlight or Play is `eas submit`, which this test does not set up (no Apple id and no Play service account are in `eas.json` on purpose).

Profiles in `eas.json`:

- **development** — a dev-client build for internal installs. Install `npx expo install expo-dev-client` before using it. Not needed for Expo Go.
- **preview** — an internal build for people to try. Android is an APK.
- **production** — a store build. The build number goes up on each build (`autoIncrement`).

Bundle ids, set now and awkward to change after the first store build: iOS `com.mixapps.motarete`, Android `com.mixapps.motarete`.
