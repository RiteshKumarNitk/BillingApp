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

- [ ] **App icon.** The app still uses Flutter's default icon. Add a 1024×1024 PNG (for example
      `assets/icon/icon.png`), add the `flutter_launcher_icons` dev dependency, configure it in
      `pubspec.yaml`, run `dart run flutter_launcher_icons`, and rebuild. Play also needs a 512×512
      version for the store listing.
- [ ] **Business details on the website.** Set `LEGAL_ENTITY_NAME`, `SUPPORT_EMAIL`,
      `SUPPORT_PHONE`, `BUSINESS_ADDRESS` and `GRIEVANCE_OFFICER_NAME` in Vercel and redeploy, so the
      privacy policy and contact page show real contact details (see billing-web `.env.example`).
- [ ] **Upload key** created and backed up (section 1).
- [ ] **Closed test.** New personal developer accounts must run a closed test with at least 12
      testers for 14 days before Play allows a production release. Organisation accounts are exempt.

### Play Console: App content

| Item | What to enter |
|---|---|
| Privacy policy | `https://billing-app-jade-beta.vercel.app/privacy` |
| App access | Parts of the app need a login: give the reviewers a working test customer account (email and password) |
| Ads | No ads |
| Content rating | Complete the questionnaire: a food-ordering app with no violence, user-to-user chat or gambling |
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
| App interactions (favourite cafes) | Yes | Optional | App functionality |
| Photos / videos | **No**: the camera only scans QR codes on the device | | |
| Crash logs, diagnostics, advertising ID | **No** | | |

### Permissions

- `CAMERA`: scanning a table's QR code. Used only on the scanner screen.
- `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION`: foreground only, for sorting cafes by distance and
  filling in an address. No background location.

### Store listing

- App name: CafeOS (the name under the icon is already "CafeOS").
- Short description (80 characters max) and full description.
- At least 2 phone screenshots; a feature graphic 1024×500.
- Contact email (shown publicly on Play): use the same `SUPPORT_EMAIL` as the website.
- Application ID `com.cafeos.cafeos_app` can never change once published. Change it now if you want a
  different one (`android/app/build.gradle.kts`, `namespace` and `applicationId`).
