# 11. Preparing for the phone app

Written 25 December 2026, on `claude/zealous-fermat-3ea7qg` at `90a6445` (`main` at `642a6cc`). Compared with the web side later the same day, when that existed: see [What the web side does now](#what-the-web-side-does-now).

This is an investigation and a written contract. **Nothing in `mobile/` was changed. None of the phone-app work
described here has been done, and none of it is this sprint's to do.** The phone app belongs to the release session.
This sprint writes only the web side, behind a check that leaves a browser exactly as it is today.

**How to read the claims.** A file name means the fact was read in that file for this document. "Not verified" means
it was not checked on a phone or in that browser, and must be before anyone relies on it. No phone, Safari or Firefox
was used.

**What was run.** The app's web files were built in a separate copy outside the repository, with the plugin versions
in `package-lock.json`. The 13 tests in `app.test.mjs` passed there. "Tried in a copy" means the medicine and dentistry
pages were added to that copy, as the first checklist describes, and opened in Chromium. "Plugin code" means the
source of those plugin versions was read. It was not run on a phone.

## The short version

| Feature | On the web now | For the release session | Leave for later |
| --- | --- | --- | --- |
| Native maps | An "Open in maps" link for a site that has a position | `openMap`, through the browser sheet the app already has | A native map view, the phone's location, map pictures kept offline |
| Offline shortlists | Ask the browser to keep saved choices, where it can be asked | `storage`, as a second copy in the app's own folder | Nothing |
| Saved rankings | Nothing new. They are already saved on the device | Covered by `storage` and `share` | The same ranking on two devices. That needs accounts |
| Deadline notifications | Alarms inside the calendar file | `scheduleDeadline`, with the notification plugin the app already has | Notifications from a web page. They need a server |
| Native sharing | The browser's share sheet where it exists, then copy or download | `share`, with the two plugins the app already has | Nothing |

Three facts shape all of it.

1. **Medicine and dentistry are not in the phone app.** `mobile/build.mjs` does not copy `/pathways/`. Until it does,
   no page in the app would ever call the bridge. See [Not in the phone app today](#not-in-the-phone-app-today).
2. **A web page never loads a phone-app library.** It calls `window.PlacementAtlasNative` if the app has put it
   there, and uses the browser otherwise. See [The bridge contract](#the-bridge-contract).
3. **Copying the pages into the app is not enough.** Tried in a copy, three things broke: the address, every link
   between the pages, and every download. See [What broke when it was tried](#what-broke-when-it-was-tried).

## The phone app as it is

Read in `mobile/README.md`, `package.json`, `capacitor.config.json`, `build.mjs`, `app/*.js`, `tests/*`,
`ios/App/App/Info.plist`, `ios/App/App/PrivacyInfo.xcprivacy`, `android/app/src/main/AndroidManifest.xml`,
`.github/workflows/mobile.yml` and `testflight.yml`.

| | |
| --- | --- |
| What it is | The pharmacy home page and its files, copied into `www/` by `build.mjs` and wrapped with Capacitor 8.7.2. One page: `index.html`. 143 files today, none under `pathways/` |
| Parts it can use | `@capacitor/app`, `browser`, `filesystem`, `local-notifications`, `share`. Nothing for location, native maps, native storage or push messages |
| What it adds | `app/main.js`, built into `atlas-app.js`: files go to the share sheet, other sites open in a browser sheet over the app, manual reminders, account deletion |
| What it asks for | iPhone: camera and photos only. Android: the app's own list has internet only, but the notification plugin adds four more when the app is built: show notifications, exact alarms, start after a restart, and keep the phone awake (plugin code). The test reads only the app's own list. Notifications are asked for when the first reminder is added (`reminders-ui.js` line 29) |
| What a test stops | A new outside service that section 11 of `privacy.html` does not name, the word `geolocation` in built code, a new permission, `www/pathways` existing, and more than 64 waiting reminders (`tests/app.test.mjs`) |
| Releases | "Send to TestFlight" runs only when a person starts it, from `main`, and runs `npm test` first |

### Where the scout report and the code differ

The code wins in each case.

| Scout report | Code |
| --- | --- |
| Medicine and dentistry downloads "would reach the share sheet with no change" | They would not. `build.mjs` puts `atlas-app.js` on `index.html` alone, and `/pathways/` is not copied. With both put right, it still fails: `main.js` reads the file with `fetch`, and the page's own rule on what it may contact blocks that. Tried in a copy |
| A lasting store "can be added later without touching callers", because `createStore` is given its storage | `createStore` reads and writes at once, in the same step (`getItem`, `setItem` in `pathways/app/core/store.js`). The bridge's storage answers later, with a promise. It cannot be passed in. It has to be a second copy beside `localStorage` |
| The bridge could reuse `notifications()` from `mobile/app/reminders.js` | That function makes up to three notices and writes its own words ("Your deadline is in one week."). The contract below sends one notice a call, with the web side's words. It is not reused |
| Suggests ids from 1,000,000 for notices from published dates | 1,000,000,000 is used below. It costs nothing and leaves more room |
| "The app manifest has no `SCHEDULE_EXACT_ALARM`", and the plugin's own list is not verified | True of the app's file. The plugin's file has it, along with `POST_NOTIFICATIONS`, so the built app has both |
| The checkout is at `38d7b57` and `mobile.yml` is out of date | The tree is at `90a6445`, on top of `642a6cc`. `mobile.yml` has the fix |
| The offline list has 22 app modules | 23, counting `app/theme.js` |

Everything else in the scout report that this document relies on was read again in the code and agrees.

## 1. Native maps

| | |
| --- | --- |
| Phone app today | No native map. The pharmacy map runs inside the app's web view: Leaflet with MapLibre (`map-basemap.js`; `build.mjs` copies the libraries into `www/vendor/`). No location: section 11 says the app does not ask for it, and a test fails if built code contains `geolocation`. A link to another site opens in a browser sheet (`main.js` lines 39 to 44), so "Directions" opens Google Maps there |
| Pharmacy website | The same map, with the libraries from jsDelivr. `sw.js` keeps the libraries and up to 700 map pictures for offline use. Google Maps links in `commute-guide.js`, `programme-preview.js`, `workspace-ux.js`, `tinder-mode.js` and `learning-library.js` |
| Medicine and dentistry | `drawMap(node, points, { home, label })` in `pathways/app/ui/map.js`: Leaflet from `/vendor/`, OpenStreetMap pictures, and a text list beside every map. No link out to a maps app. `pathways/sw.js` leaves other sites' requests alone, so it keeps no map pictures |
| What the web can do alone | An ordinary link to a map website works in every browser. A browser can also give a page the device's location, over HTTPS and with the person's permission. Nothing here uses that, and it should stay so |
| Least-risk way | Keep the Leaflet map. Add one "Open in maps" action for a site with a position, through `openMap`. In a browser it is an ordinary link in a new tab |
| Needs from the phone app | No new plugin: `Browser.open` with the same Google Maps search link the pharmacy pages use. Section 11 already says "Following a directions link opens Google Maps". Opening the phone's own maps app instead would need a way to open other apps (`@capacitor/app-launcher`, not installed): not verified. No permission. Store privacy answers: no change expected, because only a published site's position is sent, and only when the person taps: not verified |
| Recommendation | **Web now**, at staging level. **Hand over** `openMap`. **Defer** a native map view (Google's needs a key, and this repository is public; whether MapLibre has a supported plugin: not verified), the phone's location (new permission text on both platforms, a privacy page change, and the `geolocation` test), and offline map pictures |

If the browser link goes to a map website that section 10 of `privacy.html` does not name, section 10 needs a
sentence first. `privacy.html` is not edited in this sprint.

## 2. Offline shortlists

| | |
| --- | --- |
| Phone app today | Pharmacy choices are in the web view's `localStorage`, under the website's own keys. The whole site is inside the app, so it opens offline with no offline worker (`build.mjs` leaves out `sw.js` and `pwa.js`). No native storage plugin. Android backups are off (`allowBackup="false"`). Section 11 says iPhone backups may include saved choices |
| Pharmacy website | `localStorage` keys listed as `KEYS` in `supabase-cloud.js` (`phivos-desk-v2` and others), copied to the account when signed in. `sw.js` keeps the pages and the catalogue |
| Medicine and dentistry | `createStore` in `pathways/app/core/store.js`: one record for each profession, under `atlas-pathways-v1:medicine` and `atlas-pathways-v1:dentistry`. The design adds `atlas-pathways-x1:<profession>` for new state. Loaded spreadsheets are in IndexedDB (`core/idb.js`). `pathways/sw.js` keeps every page and data file, so the pages open offline after one visit. That is browser-tested, in Chromium only. "Download a copy" and restore work from a file |
| What the web can do alone | It already works offline. The weak point is the browser clearing what was saved. Safari does so after seven days of use without a visit (see [06-launch.md](06-launch.md#testing-by-invite-link)). `navigator.storage.persist()` asks a browser to keep a site's storage. Chrome decides by itself without asking the person. Firefox asks the person. Safari: not verified |
| Least-risk way | Web: ask once, after the first save, and only if the browser has the function. Keep "Download a copy" easy to find. Phone: copy each saved record into the app's own folder through `storage` |
| Needs from the phone app | No new plugin: `@capacitor/filesystem` is installed, and files in the app's own folder do the job. No permission. `PrivacyInfo.xcprivacy` already declares file timestamps with reason `C617.1`, which is what the plugin's own notes ask for. `@capacitor/preferences` is the other route. It is a new plugin, and on iPhone it uses a store that Apple asks apps to give a reason for: not verified. Section 11 would have to say that medicine and dentistry choices are kept on the phone. Store privacy answers: no change expected, because nothing leaves the phone: not verified |
| Recommendation | **Web now.** **Hand over** `storage`, as low priority: it matters only once these pages are in the app. Capacitor's documentation warns that a phone may clear a web view's storage when space is short. Whether that happens to this app: not verified |

**The app and the website do not share storage.** They are different addresses to the web view. A shortlist made on
the website does not appear in the app, and the reverse. Until accounts exist, "Download a copy" and restore is the
only way to move one.

## 3. Saved rankings

| | |
| --- | --- |
| Phone app today | The pharmacy shortlist order is in `localStorage` (`oriel-shortlist-view-order-v1`, `placement-atlas-shortlist-display-order-v1`) and syncs with the account. Printing the shortlist becomes an HTML file for the share sheet (`main.js` lines 30 to 36) |
| Pharmacy website | The same keys, in the `KEYS` list, so they sync to `oriel_user_workspaces` |
| Medicine and dentistry | `pathways/app/core/ranking.js`. Each list is `{ order, manual, notes }` inside the saved record. It can be downloaded as a spreadsheet file, printed, or saved in the backup file (`ui/app.js`). There are no accounts: the tables are staged in `supabase/expansion/` and not applied |
| What the web can do alone | Everything it does today. A ranking is saved on the device as it changes |
| Least-risk way | Nothing native is needed to save a ranking. It is in the same record as the shortlist, so `storage` covers it. In the app, offer the spreadsheet file through `share`. `main.js` handles `window.open('').print()` but not a plain `window.print()`, which is what these pages call (`ui/app.js` line 177). What that does inside the app: not verified |
| Needs from the phone app | `storage` and `share`. Nothing else |
| Recommendation | **No separate native work.** **Defer** the same ranking on two devices. It needs accounts, which is decision 4 in [06-launch.md](06-launch.md#decisions-for-the-owner) |

One hazard to pass on. `clean()` in `store.js` keeps only the fields it knows. A backup made on a newer website and
restored into an older copy inside the app would lose the newer fields. The app's copy of these pages is as old as
its last release.

## 4. Deadline notifications

| | |
| --- | --- |
| Phone app today | Manual reminders only (`reminders.js`, `reminders-ui.js`). The person types a name, a date and a time. Notices come one week, one day and two hours before, in the phone's own time zone. At most 15, kept in `localStorage` as `atlas-app-reminders-v1`. Not linked to any published date. The wording is pharmacy's ("Check the date on Oriel first") |
| Pharmacy website | No notifications. `deadline-dates.js` shows dates on the page |
| Medicine and dentistry | No notifications. `pathways/app/core/dates.js` turns a published UK clock time into a real moment (`ukTime`) and makes a calendar file (`calendar`). "Add to calendar" downloads `placement-dates-<date>.ics`, and dentistry visits download `practice-visits-<date>.ics`. When this was written the file had no alarms in it |
| What the web can do alone | A web page cannot set a notification for a later time and have it appear after the page is closed. That needs a server that sends push messages. The browser feature made for it (Notification Triggers) was an experiment in Chrome that ended without being released. Push messages need a server and a stored address for each person, which is new personal data. On an iPhone they work only for a site added to the Home Screen, on iOS 16.4 or later. The calendar file works offline and on every platform. Whether a calendar app keeps the alarms from a file it opens differs by app: not verified |
| Least-risk way | Web: put alarms in the calendar file, and keep "Add to calendar" as the reminder for everyone. Phone: `scheduleDeadline`, on the notification plugin that is already installed |
| Needs from the phone app | No new plugin. The notification permission is the one manual reminders already ask for. Section 11 says "Reminders you add, with their name, date and time" and would have to cover notices set from published dates. iPhone keeps at most 64 waiting notifications for one app. Android 13 and later ask the person before any notification, and the plugin brings that permission. **On Android 12 and later the plugin opens the phone's "Alarms & reminders" settings screen** if exact timing is not allowed yet, unless each notification says `isExactNotification: false` (plugin code). These notices should say so: a few minutes late does no harm, and the screen would puzzle people. Whether Google Play asks anything about the exact alarm permission: not verified. Store privacy answers: no change expected: not verified |
| Recommendation | **Web now.** **Hand over** `scheduleDeadline`. **Defer** push messages |

One for the release session, separate from this work: today's manual reminders do not set `isExactNotification`, so on
Android 12 and later adding one may open that settings screen. This comes from the plugin code. It has not been seen on
a phone.

A notice set from a date that later changes is wrong. The pages inside the app are as old as the last release, so
this matters more there than on the website. Every notice must say that dates can change and where to check. The key
must change when the date changes, so that the page can find and cancel the old one when it next opens.

## 5. Native sharing

| | |
| --- | --- |
| Phone app today | `saveFile(name, text)` in `main.js` writes a text file to the app's temporary folder and opens the share sheet (`@capacitor/filesystem`, `@capacitor/share`). It is reached by replacing the click on any download link whose address starts `blob:`. Text files only |
| Pharmacy website | Download links (`app-base.js`, `simulator.js`, `theme-outcome.js`) and copy to clipboard (`simulator.js`). `navigator.share` is not used anywhere in the repository |
| Medicine and dentistry | `download(name, text, type)` in `pathways/app/ui/app.js` makes the same kind of download link. The app's script is not on that page, and if it were the download would fail (see [below](#what-broke-when-it-was-tried)) |
| What the web can do alone | `navigator.share` opens the device's share sheet. It needs HTTPS and must follow a tap or a click. It is in Safari on iPhone and Mac and in Chrome on Android. It is not in Firefox on a computer. Other browsers on a computer: not verified. To share a file, `navigator.canShare({ files })` must say yes first. Whether it works inside the phone app's web view: not verified, so the app should use the bridge |
| Least-risk way | One helper. The app's share sheet if the bridge is there, then the browser's, then copy the link or download the file as now |
| Needs from the phone app | Nothing new. Both plugins are installed, and section 11 already says "A temporary copy of any file you share or save from the app". No permission. Store privacy answers: no change expected: not verified |
| Recommendation | **Web now.** **Hand over** `share`. It is the smallest piece: `saveFile` exists already |

## The bridge contract

The web side is in `pathways/app/core/platform.js`. The two have been compared, and this document has been corrected
where they differed. The web side has been tested with a made-up bridge in Chromium, never with a phone.

```
window.PlacementAtlasNative = { version: 1,
  share({ title, text, url, files }) -> Promise<{ shared: boolean }>,
  scheduleDeadline({ key, title, body, at }) -> Promise<{ scheduled: boolean }>   // at: ISO 8601 UTC instant
  cancelDeadline(key) -> Promise<void>, pendingDeadlines() -> Promise<string[]>,
  storage: { get(key) -> Promise<string|null>, set(key, value) -> Promise<void>, remove(key) -> Promise<void> },
  openMap({ lat, lng, label }) -> Promise<void> }
```

### Rules for every method

1. The web pages never import a phone-app library. `/pathways/` has no build step, and its page runs scripts from its
   own site only (`script-src 'self'` in `pathways/index.html`).
2. The app sets `window.PlacementAtlasNative` itself. It is the same pattern as `window.PlacementAtlasTurnstile`
   (`main.js` line 13).
3. The web side looks for the bridge at the moment of each call, not once when the page loads.
4. `version` must be exactly `1`. Any other value is treated as no bridge.
5. Each method is looked for on its own. A bridge may supply some and not others. A missing method means the browser
   route.
6. Every method returns a promise. A promise that fails, or a method that throws, means "the app could not do it".
   The web side then uses the browser route, if there is one. Inside the app there is no working browser route for a
   file, so there the page must say plainly that the file was not saved.
7. A method is called only as the direct result of a tap or a click.
8. The bridge opens no connection of its own. It never writes what it is given to a log, an account or any other
   service.
9. New methods may be added under version 1. Changing what an existing method means needs version 2.

### `share({ title, text, url, files })`

| | |
| --- | --- |
| The web sends | `title`: a short plain name. `text`: plain text, optional. `url`: an `https://placementatlas.co.uk/` address, optional. `files`: optional. At least one of `text`, `url` and `files` |
| `files` | An array with one `File` object, as `navigator.share` takes. `platform.js` sends it this way, though no page shares a file yet |
| The phone must | Open the share sheet. For a file: read it with `file.text()`, not `fetch`, which the page blocks. Write it to the temporary folder with a cleaned name, and pass it on, as `saveFile` does. Answer `{ shared: true }` when the sheet finishes, and `{ shared: false }` when the person closes it or nothing could be shared |
| Limits | Text files only: `saveFile` writes text. No size limit is set. The phone may refuse a large file with `{ shared: false }` |
| When it fails | `{ shared: false }`: the page says nothing was shared and leaves its buttons where they are. It does not open a second sheet. A failed promise: the browser route. The plugin fails with "Share canceled" when the person closes the sheet, on both phones (plugin code). `main.js` line 22 already looks for "cancel". It also fails if a sheet is already open. On Android a finished sheet may only mean that an app was chosen, not that anything was sent: not verified |
| Never sent | In `title`, `text` or `url`: preferences, a postcode, a home position, notes, a trainer's name, anything from a loaded Oriel file, or anything worded as a chance of allocation. A link holds only the profession, the page and public ids. **One exception: a shared saved search also carries its filters and the words the person typed in the search box.** Without them the link would open a different list. The page shows the words and says that they are included. A full postcode in them is refused. The name the person gave the search is never sent |

A file is passed only when the person pressed the button for that file. It is the same file "Download" gives in a
browser. A ranking file can hold the person's notes and rows from a file they loaded, because that is the file they
asked for. Section 10 of `privacy.html` already says so. The loaded Oriel file itself is never passed. Whether a
ranking file may go this way is question 4 below.

### `scheduleDeadline({ key, title, body, at })`

| | |
| --- | --- |
| The web sends | One call for one notification. `key`: a stable id of lower-case letters, digits and `: . _ -`, made from the profession, the cycle, the published event, which notice it is, and the date. `title`: the event's published name, in that profession's own words. `body`: fixed words that include that dates can change and where to check. `at`: when the notification should appear, as an exact moment in UTC, for example `2027-02-10T09:00:00.000Z`. It is not the deadline itself |
| The phone must | Ask for the notification permission on the first call, as `reminders-ui.js` line 29 does. Give the key a whole-number id from the reserved range, so the same key sent again replaces the first and does not add a second. The key can travel in the notification's `extra` field, which comes back in the plugin's list of waiting notifications on both phones, so no separate list is needed (plugin code). Schedule one notification at `at`, with `allowWhileIdle: true` and `isExactNotification: false`. Then look for it in the list of waiting notifications, and answer `{ scheduled: true }` only if it is there. On iPhone the plugin answers before the phone has accepted the notification, so its answer alone is not proof (plugin code) |
| Limit: how many | iPhone keeps at most 64 waiting notifications (`reminders.js` line 4, tested at `app.test.mjs` line 29). Manual reminders can use 15 × 3 = 45. That leaves **19** for this method. The phone refuses the twentieth |
| Limit: ids | A manual reminder numbered `n` uses notification ids `n × 10` to `n × 10 + 3` (`reminders.js` lines 24 and 25). `n` starts at 1 and goes up (`nextId`, line 35), so today's ids are 10, 11, 12, 13, 20 and so on. The code sets no top. This method must use ids from **1,000,000,000** up. A manual reminder would have to be number 100,000,000 to reach that. The largest id the plugin allows is 2,147,483,647 (plugin code) |
| Limit: time | The phone must refuse a past `at` itself. On iPhone the plugin shows a past notification at once instead of refusing it (plugin code). `at` is an exact moment. The phone must not read it as a time in its own zone. Published dates are UK clock times and the web side has already converted them (`ukTime` in `core/dates.js`). Manual reminders are different: they use the phone's zone (`parse`, `reminders.js` line 7) |
| Limit: text | `key` up to 120 characters, `title` up to 80, `body` up to 160. `platform.js` sends nothing longer. The phone should refuse a longer one |
| When it fails | `{ scheduled: false }` when permission is refused, when there is no room, when `at` is not a real moment or is not in the future, or when the plugin fails. The page then says plainly that no notification was set, and offers the calendar file. It never says a notice is set when it is not |
| Never sent | Preferences, a postcode, a home position, notes, the name of a person or a practice the person typed, a programme from a loaded Oriel file, a position in a ranking, or any word about chances. The text can show on a locked screen |

A date published with no time has no exact moment. The web side does not invent one. Its notices appear at nine in the
morning, one week and one day before, and the words give the date and no hour.

Dentistry practice visits hold names the person typed. They stay in the calendar file and are not sent here.

### `cancelDeadline(key)` and `pendingDeadlines()`

| | |
| --- | --- |
| `cancelDeadline` | Cancels the waiting notification for that key. It succeeds whether or not there was one. It fails only if the plugin fails. It never touches a manual reminder |
| `pendingDeadlines` | Answers with the keys still waiting, taken from the phone's own list of waiting notifications and not from memory. It lists only notices set through this bridge, never a manual reminder. An empty list when there are none |
| How the web uses them | When the overview opens, which is where the dates are: cancel every key that is no longer in the published dates, and tell the person. They can then press "Remind me" for the new date. This is how a changed date is put right |

### `storage.get`, `storage.set`, `storage.remove`

| | |
| --- | --- |
| The web sends | Text keys and text values. Every key starts `atlas-pathways-`. A value is one saved record, as JSON |
| The phone must | Refuse any other key, so this method can never read or change pharmacy's saved data or `atlas-app-reminders-v1`. Keep each value in the plugin's `Library` folder. Not `Cache`, which the phone may empty. Not `Data`, which on iPhone is the documents folder. Write the whole value before replacing the old one. `get` answers `null` when there is nothing |
| How the web uses it | `localStorage` stays the working copy, because `createStore` reads it in one step. After each save the page also calls `set`. When a page opens with nothing in `localStorage` and a record here, it puts that record back, and reads it through `clean()`. "Delete everything" must call `remove` and wait for it before saying the data is gone. Otherwise deleted choices would come back |
| Limits | A size limit is needed and is not fixed. Proposed: accept 2 MB a value and refuse more |
| When it fails | `get` fails: treat it as nothing kept there, and carry on with `localStorage`. `set` fails: the page still works from `localStorage`. `remove` fails: the page must say that not everything was deleted |
| Never sent | A loaded Oriel file, or a full postcode. The file stays in IndexedDB. Nothing given to this method ever leaves the phone, apart from the phone's own backups, which section 11 already mentions |

**This method is the one exception to "never send preferences or notes".** The saved record holds preferences, notes,
names of trainers, the first half of the home postcode and a rough home position. If the person ranked programmes from
a file they loaded, it also holds their ids, which are made from the programme codes and names in that file
(`toRelease` in `core/import.js`). It is the same text `localStorage` holds, and it stays on the phone. If none of that
should cross the bridge, leave `storage` unused. It is optional, and everything else works without it.

### `openMap({ lat, lng, label })`

| | |
| --- | --- |
| The web sends | `lat` and `lng`: the published position of a real site or practice. `label`: its published name |
| The phone must | Check that the numbers are a real position, then open a map at that point, in the browser sheet or a maps app. Succeed once it has opened |
| Limits | `lat` from -90 to 90, `lng` from -180 to 180. Proposed: `label` up to 80 characters |
| When it fails | A failed promise. The web side opens its ordinary link, which goes to OpenStreetMap |
| Never sent | The person's home position or postcode, so there are no directions from home. A place the person typed beside a trainer. A position from fictional sample data |

### What may cross, in one table

| | `share` link and text | `share` file | `scheduleDeadline` | `storage` | `openMap` |
| --- | --- | --- | --- | --- | --- |
| Preferences | Never, except the filters of a saved search the person shares | Only in a backup file the person asked for | Never | Yes, kept on the phone only | Never |
| Full postcode | Never | Never. It is not saved | Never | Never. It is not saved | Never |
| First half of the postcode, rough home position | Never | Only in a backup file the person asked for | Never | Yes, kept on the phone only | Never |
| Notes | Never | Only in a ranking or backup file the person asked for | Never | Yes, kept on the phone only | Never |
| A loaded Oriel file | Never | The file itself: never. Rows the person ranked: in their ranking file, and as ids in a backup file | Never | The file itself: never. Ids of programmes the person ranked: yes, kept on the phone only | Never |

### What the web side does now

All of it is at staging level. An invited tester without staging has none of it.

| Part | In `platform.js` | Used by a page |
| --- | --- | --- |
| `share`, for a link | Yes | Yes: item pages and saved searches |
| `share`, for a file | Yes | **No.** Every download is still an ordinary download. In the app these would fail until a page uses `share` for files or `main.js` changes |
| `scheduleDeadline`, `cancelDeadline`, `pendingDeadlines` | Yes | Yes: "Remind me" beside each date that closes. "Remind me" in a browser offers a calendar file |
| `storage` | Yes | Yes: after each save, at start, and in "Delete everything" |
| `openMap` | Yes | Yes: "Open in maps" on published towns, programme sites and practices |
| Asking the browser to keep saved choices | Yes | Yes: once a visit, after something worth keeping has been saved |

How it uses the bridge, where the contract left room:

- **Two notices for each date**, one week and one day before, at the same UK clock time as the deadline. A date with no
  time gets nine in the morning, and the words give no hour.
- **The key** is `<event id>:end:<week or day>:<end date>`, in lower case. A changed date gives a new key.
- **When the overview or the Scotland page opens in the app**, once a visit for each profession, notices for dates that have changed or gone are cancelled and the
  person is told. They are not set again by themselves. If staging data could not be loaded, a missing date is left alone.
- **"Delete everything"** cancels this profession's notices, and says so if the phone would not cancel one.
- **Titles** are cut to 120 characters for `share`, and its text to 300. Both can be cut further by the phone.
- **The stored copy** goes back into `localStorage` before anything is read, and then passes through `clean()`. Text that
  cannot be read is treated like any damaged record.
- **No size limit** is applied by the web side. If the phone refuses a large value, the page carries on and says nothing.

## What the release session would have to change

**None of this is done. None of it is this sprint's to do.** It is a list to work from, and the release session may
choose differently. Do the first group before the second: a bridge that no page calls does nothing.

### What broke when it was tried

The pages were added to a copy of the built app, with the app's script on them, and opened in Chromium. The small
server used follows the app's rule for addresses with no file ending. It is not a phone.

| What | Result | Why |
| --- | --- | --- |
| Opening `/pathways/` | The pharmacy home page appears | Capacitor gives the main `index.html` for any address with no file ending, on both phones (plugin code). The address in the app has to be `/pathways/index.html` |
| Opening `/pathways/index.html` | Works, with both professions open | |
| Tapping any link between the pages | It opens the live website instead of the next page | `main.js` line 42 sends every address on the app's own site that ends in `.html`, except `/index.html`, to the browser sheet. Links such as `#/medicine/explore` count |
| Any download | Nothing is saved, and the person is not told | `main.js` line 26 reads the file with `fetch`. The page's rule in `pathways/index.html` allows its own site and Postcodes.io only, so the browser blocks it. The error message is lost too, because these pages have no `#toast` |

Two trial changes to `main.js` in the copy fixed the last two rows as far as Chromium can show. Links stayed in the
app, and the file's text was read without `fetch`. The share sheet itself was not tested.

### First, put the pages in the app

- [ ] Decide whether to do it at all. See questions 1 and 2.
- [ ] `mobile/build.mjs`: copy `pathways/index.html`, `pathways/styles.css`, `pathways/app/**` and
      `pathways/data/*.json`. Leave out `pathways/sw.js`, `pathways/package.json`, `pathways/staging/` and
      `pathways/data/held/`.
- [ ] `mobile/build.mjs`: change `pathways/index.html` with `edit()`, so the build stops if the page changes. Add
      `data-atlas-app` to `<html lang="en"`. Add `<script src="../atlas-app.js" defer></script>` before the page's
      own module, so the bridge is there first.
- [ ] Add a way in. The pharmacy home page has no link to these pages. It must point to `pathways/index.html`, not
      `pathways/`.
- [ ] `mobile/app/main.js` line 42: let `/pathways/index.html` stay in the app, or no link inside the pages works.
- [ ] `mobile/app/main.js` lines 24 to 28: read the file without `fetch`, or have the web side send every file
      through `share`. Give `say` somewhere to write on these pages, which have a `#live` line and no `#toast`.
      Do not loosen the page's contact rule for this.
- [ ] Decide what "open" means in the app. The app runs on `localhost` (comment in `build.mjs`), and
      `pathways/app/core/flags.js` treats `localhost` as a developer's computer: both professions open without an
      invite, held data is asked for (seen in the copy, where it was not found), and by the design staging is on. If
      that is put right, an invite cannot be used either, because the app has no address to add `?beta=on` to. The
      fix is a change to `flags.js`, with its tests in `tests/pathways/`, or an `edit()` of that file in `build.mjs`.
- [ ] Check on a phone that the page starts at all. It allows scripts from its own site only. On
      Android, Capacitor adds its own start-up script outside the page where the phone's web view can do that, and
      writes it into the page where it cannot (plugin code). The page's rule should block the second kind, so an
      older Android phone needs a check: not verified.
- [ ] Check `navigator.serviceWorker.register('sw.js')` on a phone. In the copy there was no `sw.js`, and the page
      ignored the failure and worked. On a phone: not verified.
- [ ] `mobile/app/app.css`: the rule that keeps clear of the clock and camera is written for pharmacy's `.shell`.
      The medicine and dentistry page handles the bottom edge only. Check the top on a full-screen phone.
- [ ] `mobile/ios/testflight.sh`: add `public/pathways/index.html` to the files that must be in the package.
- [ ] `.github/workflows/mobile.yml`: add `pathways/**` to its paths. Without it, a change to these pages could
      break the app's build and nobody would see until the next TestFlight run.
- [ ] `privacy.html` section 11 opens "The app is the pharmacy planner in app form". Change it before release, and
      say that section 10 applies inside the app too.
- [ ] Plan the branches. `tests/pathways/data.test.mjs` fails a branch that changes `pathways/` together with
      `mobile/`. Use two pull requests, or widen that test on purpose.

### Then, supply the bridge

- [ ] `mobile/app/bridge.js`, new, with no app code in it, like `reminders.js`: check a key, choose an id for a key
      from 1,000,000,000 up without reusing one that is taken, count the room left, check `at`, check a storage key.
- [ ] `mobile/app/main.js`: set `window.PlacementAtlasNative = { version: 1, … }`. `share` reuses `saveFile` and
      `Share.share`. `openMap` uses `Browser.open`. `scheduleDeadline`, `cancelDeadline` and `pendingDeadlines` use
      `LocalNotifications`. `storage` uses `Filesystem` in the `Library` folder.
- [ ] `mobile/app/reminders.js`: keep `MAX = 15` and add the 19 beside it, so one test can hold both to 64.
- [ ] `mobile/app/reminders-ui.js`: no change is needed. Consider listing bridge notices in the Reminders card, so
      a person can see and remove every notice in one place. Section 11 tells people to remove reminders in
      Preferences.
- [ ] `mobile/package.json`: no new plugin on the route recommended here. Raise the version for the release.
- [ ] `mobile/capacitor.config.json`, `Info.plist`, `AndroidManifest.xml`, `PrivacyInfo.xcprivacy`: no change
      expected on that route. The Android notification permissions come with the plugin. Confirm on a real
      iPhone and a real Android phone: not verified.
- [ ] `privacy.html` section 11: reminders can now come from published dates, and medicine and dentistry choices
      are kept in the app's own folder. It already says that a reminder's name may show on the lock screen. It also
      says that signing out or deleting the account clears saved choices from the phone. That covers the pharmacy
      keys only (`KEYS` in `supabase-cloud.js`), so say that medicine and dentistry choices stay until "Delete
      everything" is used. A change to this file also runs the "Phone app" checks, and tells search engines when it
      is merged.
- [ ] Store privacy forms: read them again against the new section 11. Nothing new leaves the phone on this route,
      so no new answer is expected: not verified.
- [ ] `mobile/README.md`: add the new rows to its table.

### Tests in `mobile/tests` that would have to change

| Test | Change |
| --- | --- |
| `app.test.mjs` line 48, "no website tracking, donations, Google sign-in or remote code in the app" | Take `pathways` out of the list of things that must not exist. Add `pathways/sw.js`, `pathways/staging` and `pathways/data/held` to it |
| `app.test.mjs` line 29, "iOS keeps 64 at most" | Count the bridge's 19 as well: `MAX * 3 + 19 <= 64` |
| `app.test.mjs` line 50, "every file the page asks for is in the app" | Check `pathways/index.html` and every import in `www/pathways/app` too |
| `app.test.mjs` line 68, "the privacy page matches what the app contacts and asks for" | It reads only the files at the top of `www/`. Read `www/pathways/` as well. The two services those pages contact, OpenStreetMap and Postcodes.io, are already in its list. Keep the `geolocation` ban over the new files |
| `app.test.mjs`, new | The bridge's rules: the same key gives the same id; ids start at 1,000,000,000 and never meet a manual one; the twentieth is refused; a past time is refused; a storage key outside `atlas-pathways-` is refused; cancelling leaves manual reminders alone |
| `app-smoke.cjs`, new | The medicine and dentistry page opens in the built app with no errors and no request to another site. A link between its pages stays in the app. A download reaches the share sheet. `window.PlacementAtlasNative.version` is `1`. A notice can be set, listed and cancelled. "Delete everything" empties the bridge's storage. A profession that is not open stays closed |
| `app-smoke.cjs`, existing | No change. The pharmacy checks must pass as they are |

On the web side, the tests for `platform.js` in `tests/pathways/` belong to this sprint. They use a made-up bridge.

## Not in the phone app today

Checked in `mobile/build.mjs`, lines 12 to 15. It copies `index.html`, seven folders (`assets`, `bundles`, `data`,
`fonts`, `icons`, `vendor`, `map-styles`) and the files at the top of the repository that end in `.js`, `.css`,
`.json`, `.svg`, `.webp` or `.png`. `pathways/` is in none of those. Running it in a copy gave 143 site files and no
`pathways` folder. `app.test.mjs` line 48 fails if `www/pathways` exists. The pharmacy home page has no link to
`/pathways/`.

So today, in the app, there are no medicine or dentistry pages, and no page that would call the bridge.

There are two ways to change that.

| | Put the pages inside the app | Open the website's pages over the app |
| --- | --- | --- |
| How | The first checklist above | Add a link to `pathways/index.html`. `main.js` already opens such a link on the website, in the browser sheet (tried in a copy). A link to `pathways/` would not work |
| Offline | Yes | Only after a visit, if the sheet keeps the offline copy: not verified |
| Dates and data | As old as the last app release | Current |
| Bridge | Available | Not available. The sheet is a separate browser, so no notifications and no app storage |
| Saved choices | In the app | In the sheet's own storage. Whether that is shared with Safari: not verified |
| Who can use it | Both professions open, unless `flags.js` is changed | Invited people only, and the sheet must have seen the invite link |
| Work | Larger, and the two sets of tests meet | Small |

A third way is to load the live website inside the app's own web view. It would hand the bridge to pages that
arrive over the network. It is not recommended.

## Keeping the website and the installed web app as they are

**What must not change**

- `manifest.webmanifest`, `pwa.js` and the pharmacy `sw.js`. None of this work needs them. The name of the pharmacy
  cache is fixed by a test.
- `pathways/sw.js`: its scope, its offline list and its version rule. A new module such as `platform.js` must be in
  the offline list and stamped, or a test fails.
- Storage names: keys that start `atlas-pathways-`, the `atlas-pathways` database, caches that start
  `atlas-pathways-`. They must never be added to `KEYS` in `supabase-cloud.js`.
- The page's rule for what it may contact (`pathways/index.html`). Nothing here needs a new service.
- The lines in `index.html`, `map-basemap.js`, `supabase-cloud.js` and `onboarding.js` that `build.mjs` matches,
  and the ids `main.js` uses (`#prefs`, `#toast`, `#pwaOfflineNotice`). A change stops the app's build.
- The buttons people have now. "Download", "Add to calendar", "Print" and "Download a copy" keep doing what they do.

**Why a browser behaves as before**

1. In a browser `window.PlacementAtlasNative` does not exist. Nothing in the repository defined or read it when
   this was written. Only the phone app would ever set it.
2. Each helper asks three questions in order: is the bridge there, does the browser have the feature, and if neither,
   do what the page does today. With no bridge, the first answer is always no.
3. The check is made at each call and for each method, so half a bridge, or a bridge with another version, also
   ends at the browser.
4. The page runs scripts from its own site only, so no other site's script can put a false bridge there.
5. Everything new is at staging level. A visitor, or an invited tester who has not switched staging on, gets the
   pages as they were.
6. The installed pharmacy web app has no bridge either. It is a browser.

One thing does change in a browser, on purpose and at staging level only: where the browser has its own share
sheet, a "Share" action may appear beside the existing buttons.

## Open questions for the owner

1. Should the phone app include medicine and dentistry before they are open to everyone? Today it has neither, and
   an invite link cannot be used inside the app.
2. If it should, which way: inside the app, where it works offline but its dates are only as new as the last
   release, or the website's pages opened over the app, where dates are current but there are no notifications?
3. Are you content for the app to set reminders from published dates, with the deadline's name showing on a locked
   screen, and for section 11 of the privacy page to say so? It covers only reminders a person types today.
4. May a ranking file that a person exports go through the phone's share sheet? It can hold their notes and rows
   from a file they loaded. In the app it is the only way to save a file.
5. Up to 19 deadline notices can wait beside the 15 manual reminders, which can use 45. Is that the right split?
6. "Open in maps" on the website now goes to OpenStreetMap, which section 10 of the privacy page already names. Are you
   content with that? Pharmacy uses Google Maps, and the older "Directions" links beside it still do.
