# Placement Atlas phone app

One app for iPhone and Android, built from the website's own files with [Capacitor](https://capacitorjs.com). There is no second copy of the planner to maintain: `build.mjs` copies the site into `www/` and makes the few changes below. If a site file changes so that an edit no longer fits, the build stops.

| On the website | In the app |
| --- | --- |
| Google or email sign-in | Email and password, or an emailed code. Google blocks its sign-in inside apps. Someone who joined with Google can use the emailed code with the same address |
| Security check inside the sign-in window | The same check on `app-check.html`, opened over the app |
| Downloads and printing | The phone's share sheet |
| Text in fixed sizes | Follows the iPhone's text size setting, up to 135%, and two fingers zoom. Android already enlarges text by itself |
| "This browser", "Refresh the page", the study tools, the GitHub and LinkedIn links | Reworded for an app, or left out. The list is in `build.mjs` |
| Other websites and reading pages | Open over the app |
| LinkedIn adverts, crash reporting, donation links | Left out |
| Account deletion by email | A button in Preferences. It removes the photo, then calls `atlas_delete_my_account`, switched on in the live database on 25 December 2026 |
| – | Deadline reminders in Preferences, stored only on the phone |

Programmes are part of the app, so they work offline, and a catalogue change needs a new app release.

## Work on it

Needs Node 22.

```bash
cd mobile && npm ci && npm test
```

`npm run sync` rebuilds and updates both phone projects. Open `ios/App/App.xcodeproj` in Xcode 26 or later, or `android/` in Android Studio. The "Phone app" workflow builds both on GitHub, tests them and keeps iPhone pictures and an Android test app for 14 days. After a logo change, run `node artwork.cjs`.

## Try it on an iPhone with TestFlight

Once, with the paid Apple Developer Program:

1. Register the app ID `uk.co.placementatlas.app` at [Identifiers](https://developer.apple.com/account/resources/identifiers/list), then add a new app with it in [App Store Connect](https://appstoreconnect.apple.com/apps).
2. In App Store Connect, open Users and Access, Integrations, Team Keys, and create a key with **Admin** access. A less powerful key may not be allowed to sign the app.
3. Save four [repository secrets](https://github.com/phivosmichailides/Placement_Atlas/settings/secrets/actions): `APPLE_TEAM_ID`, `APP_STORE_KEY_ID`, `APP_STORE_ISSUER_ID`, and `APP_STORE_KEY`, which is the whole text of the `.p8` file.

Then, for each new version, run [Send to TestFlight](https://github.com/phivosmichailides/Placement_Atlas/actions/workflows/testflight.yml) from `main`. The build number goes up by itself. The version comes from `mobile/package.json`.

## Try it on Android with Google Play

Once, with a [Google Play developer account](https://play.google.com/console/signup):

1. In Play Console, create the app with the package name `uk.co.placementatlas.app`.
2. Make the upload key on a Mac, in Terminal. It is saved in Documents and copied. Running this again copies the same key.

```bash
(umask 077; cd ~/Documents && f=placement-atlas-upload-key.pem && { [ -e $f ] || openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 10000 -subj "/CN=Placement Atlas" -keyout $f -out $f 2>/dev/null; } && grep -q "END PRIVATE KEY" $f && grep -q "END CERTIFICATE" $f && pbcopy < $f && echo "COPIED") || echo "DID NOT WORK"
```

3. Save it as the [repository secret](https://github.com/phivosmichailides/Placement_Atlas/settings/secrets/actions) `ANDROID_UPLOAD_KEY`.

Then, for each new version, run [Pack for Google Play](https://github.com/phivosmichailides/Placement_Atlas/actions/workflows/play.yml) from `main`, download `google-play` from the finished run, unzip it, and upload the `.aab` file in Play Console as an internal test. Internal testing works straight away for up to 100 testers. A personal account must also run a [closed test](https://support.google.com/googleplay/android-developer/answer/14151465) with at least 12 testers for 14 days in a row before the app can go public.

## Before the stores

1. Merge, so that `app-check.html` is on the website. Sign-in in the app needs it.
2. Test on a real iPhone: sign in, reminders, file sharing, account deletion.
3. Fill in the stores' privacy questions to match section 11 of `privacy.html`. Google Play also asks for a web link about account deletion: `https://placementatlas.co.uk/privacy.html#delete-account`.
4. Register `uk.co.placementatlas.app` in both stores. It can't be changed after release.

Signing keys never belong in this repository, which is public.
