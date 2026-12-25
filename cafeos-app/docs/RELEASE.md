# CafeOS app: release builds and Google Play

Production website: `https://billing-app-jade-beta.vercel.app`. If you move to your own domain,
replace it everywhere below and rebuild the app with `--dart-define=API_BASE_URL=https://<domain>/api/mobile`.

## 1. One-time: create the upload key

Google Play identifies your app updates by the key that signs them. **If you lose this key or its
passwords, you need Google support to reset it, and you can't publish updates until then.** Create it once and back it
up in two places outside this computer (for example a password manager and an encrypted drive).

Any JDK 17+ has `keytool`; Android Studio ships one:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v `
  -keystore "$env:USERPROFILE\cafeos-upload.jks" `
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

Then create `cafeos-app/android/key.properties` (git-ignored, never commit it):

```properties
storePassword=<the keystore password you chose>
keyPassword=<the key password you chose>
keyAlias=upload
storeFile=C:/Users/<you>/cafeos-upload.jks
```

Without `key.properties`, release builds are signed with the **debug** key and Gradle prints a
warning. Those builds are fine for testing on phones but Google Play rejects them.

Turn on **Play App Signing** when you create the app in Play Console (it is the default): Google
keeps the key that signs what users download, and the key above is only your upload key.

## 2. Every release

1. Bump `version:` in `pubspec.yaml`. `1.0.1+2` means version name 1.0.1, version code 2. The
   version code must go up for every upload. Also update `appVersion` in
   `lib/core/utils/app_constants.dart`, which the Settings screen shows.
2. Build from `cafeos-app/`:

   ```bash
   flutter build appbundle --release   # upload this: build/app/outputs/bundle/release/app-release.aab
   flutter build apk --release         # for installing on a test phone: build/app/outputs/flutter-apk/app-release.apk
   ```

3. Upload the `.aab` in Play Console → Test and release.

## 3. Before the first Google Play release

### Blockers (Play will reject the app without these)

- [x] **App icon.** Done: coffee cup on the coral gradient, with an Android adaptive icon and a
      themed (monochrome) layer. Upload `branding/play-store-icon-512.png` as the store icon. To
      change the design, edit `branding/generate-icons.cjs` and run it as its header says; it rewrites
      every Android, iOS and web icon.
- [x] **Contact details on the website.** Done in `billing-web/lib/legal/site.ts` (name, email,
      phone, address, grievance officer). The privacy policy names **Ritesh Kumar** as the operator:
      the Play developer account must be in the same name.
- [ ] **Windows Developer Mode** on the build PC (Settings → System → For developers). Flutter
      needs symlinks because the project also has `windows/` and `linux/` folders. Without it,
      build from a copy of `cafeos-app` that leaves out `windows/`, `linux/`, `macos/` and `build/`
      (how the 2026-12-25 test APK was built).
- [x] **Android build tools.** Done 2026-12-25: Gradle 8.14.3, Android Gradle Plugin 8.11.1 and
      Kotlin 2.3.20, the minimums for Flutter 3.47 (the old 8.12 / 8.9.1 / 2.1.0 no longer build).
      Flutter warns that it will soon want Gradle 9.1+ and AGP 9.0.1+; that move needs testing
      with every plugin, so it was not made here.
- [ ] **Upload key** created and backed up (section 1).
- [ ] **Closed test.** New personal developer accounts must run a closed test with at least 12
      testers for 14 days before Play allows a production release. Organisation accounts are exempt.

### Play Console: App content

| Item | What to enter |
|---|---|
| Privacy policy | `https://billing-app-jade-beta.vercel.app/privacy` |
| App access | Parts of the app need a login: give the reviewers a working test customer account (email and password). For Discover's owner area (Discover → shop icon), also give a test cafe owner login, or explain that it is only for cafes on CafeOS |
| Ads | No ads |
| Content rating | Complete the questionnaire: a food-ordering app with no violence, chat or gambling. Since Discover, users **do share content**: cafes post photos and videos, and customers post star ratings and written reviews that others can read. Answer yes to user-generated content |
| Target audience | 18 and over (the privacy policy says CafeOS is not meant for under-18s) |
| Data safety | See the table below |
| Account deletion | In the app: Profile → Settings → Delete account. Web link: `https://billing-app-jade-beta.vercel.app/delete-account` |
| Government / financial / health apps | Not applicable |

### Data safety answers

Matches the app and backend as of December 2026. Update it whenever the app starts collecting
something new, such as push notifications or crash reporting.

- Data is encrypted in transit: **Yes** (HTTPS only).
- Users can request deletion: **Yes** (in the app and on the website).
- No data is shared with third parties for their own purposes. Orders go to the cafe the user
  ordered from, which is part of providing the service, not "sharing" in Play's sense.

| Data type | Collected | Optional? | Purpose |
|---|---|---|---|
| Name | Yes | Required | Account management, app functionality (orders) |
| Email address | Yes | Required | Account management |
| Phone number | Yes | Optional | Account management, app functionality |
| Physical address | Yes | Optional (saved addresses) | App functionality |
| Approximate and precise location | Yes | Optional | App functionality: sort cafes by distance. Sent with the request, not stored, except coordinates the user saves with an address |
| Purchase history (orders) | Yes | Required to order | App functionality |
| Other in-app messages (order notifications) | Yes | Automatic | App functionality |
| App interactions (favourite cafes; Discover likes and saves) | Yes | Optional | App functionality |
| Other user-generated content (Discover ratings, reviews and reports) | Yes | Optional | App functionality. Reviews show the first name and last initial |
| Photos / videos | Yes, **only from cafe owners** who post to Discover (picked from their gallery) | Optional | App functionality. Customers' photos and videos are not collected; the camera only scans QR codes on the device |
| Crash logs, diagnostics, advertising ID | **No** | | |

### User-generated content (Discover)

Play's user-generated content policy applies once people can read each other's reviews and cafes'
posts. What the app already has:
- Report a post or a review (reasons: spam, inappropriate, misleading, other). Three reports from
  different people hide it until support checks it in the superadmin screen Platform → Discover reports
  (`billing-web/docs/DISCOVER.md`, "Moderation").
- Hide a cafe's posts from your own feed.
- Owners can only post on their own cafe; music is from a built-in library, so no uploaded songs.

Still needed before release:
- [x] Add Discover (reviews, likes, saves, owners' photos and videos) to the privacy policy and the
      account-deletion page on the website, and a line on acceptable posts and reviews to the terms.
      Done 2026-12-25 (terms section 7).
- [ ] Decide who checks reports, and how fast. The superadmin screen exists (Platform → Discover
      reports, since 2026-12-25).

### Permissions

- `CAMERA`: scanning a table's QR code. Used only on the scanner screen.
- `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`: foreground only, for sorting cafes by distance and
  filling in an address. No background location.
- Photos and videos (Discover owners only): picked with the system photo picker, so the app asks for
  no storage or media permission on Android. iOS: `NSPhotoLibraryUsageDescription` is set in
  `ios/Runner/Info.plist`.

### Store listing

- App name: CafeOS (the name under the icon is already "CafeOS").
- Short description (80 characters max) and full description.
- At least 2 phone screenshots; a feature graphic 1024×500.
- Contact email (shown publicly on Play): info@innovatex-technology.com, the same as the website and
  the app's Settings → Help & Support. Phone (optional on Play): +91 96643 61738. Play sends a
  verification code to this address, and users' deletion requests arrive there.
- Feature graphic 1024×500: not made yet.
- Application ID `com.cafeos.cafeos_app` can never change once published. Change it now if you want a
  different one (`android/app/build.gradle.kts`, `namespace` and `applicationId`).
