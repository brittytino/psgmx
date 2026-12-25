# Mobile app

The student app of the placement platform, built with Flutter for Android, iOS and
the browser. It uses the same Supabase database as the web app in `apps/web`, so set
that up first.

You need the [Flutter SDK](https://docs.flutter.dev/get-started/install) (stable
channel) and, for Android builds, Java 17 or 21.

## Configure

```bash
cd apps/mobile
cp .env.flutter.example .env.flutter
```

| Setting | Value |
| --- | --- |
| `SUPABASE_URL` | Address of your Supabase project or self-hosted gateway |
| `SUPABASE_ANON_KEY` | Public anon key of that project |
| `WEB_APP_URL` | Address of your web app. Sign-in codes, AI features and coding tasks go through it. The older name `APP_API_URL` also works |

These values are compiled into the app and anyone can read them. Never put a
service-role key or another server secret here. If one is missing, the app shows a
screen that names it.

The Android app only connects over HTTPS.

## Run

```bash
flutter pub get
dart run build_runner build --delete-conflicting-outputs
flutter run --dart-define-from-file=.env.flutter
```

`build_runner` creates `lib/data/local_database.g.dart`. Generated files are not
committed, so run it after cloning and whenever `lib/data/local_database.dart`
changes.

Checks:

```bash
flutter analyze
flutter test
```

## Name, colours and features

The Placement Representative changes these in the web admin console. The app picks
them up when it starts or is reopened, so no new build is needed:

- app name, tagline, main colour, support email and footer
- institution, department and programme
- the wording for each role and for the register number
- which features are switched on

The name and icon on the phone's home screen are part of the build:

| What | Where |
| --- | --- |
| Android name | `android:label` in `android/app/src/main/AndroidManifest.xml` |
| iOS name | `CFBundleDisplayName` in `ios/Runner/Info.plist` |
| Browser name | `web/manifest.json` and `web/index.html` |
| Icon | Replace `assets/images/logo.png`, then run `dart run flutter_launcher_icons` |
| Splash screen | Run `dart run flutter_native_splash:create` after replacing the icon |

If you publish the app in a store, also choose your own application ID: change
`applicationId` in `android/app/build.gradle.kts` and the bundle identifier in Xcode.
Do this before the first release, because it cannot be changed afterwards.

## Build

```bash
flutter build apk --release --dart-define-from-file=.env.flutter
flutter build web --release --dart-define-from-file=.env.flutter
```

Add `--no-web-resources-cdn` if students' devices cannot reach Google's servers:
the rendering engine is then served from your own host. The app's own
fonts still come from `fonts.gstatic.com`; without them it uses a built-in font.

`build/web` is a static site that any web server can host. Unknown paths must return
`index.html`; `firebase.json` contains this rule for Firebase Hosting. Serve it over
HTTPS, otherwise browsers block the microphone and home screen installation.

iOS builds need a Mac with Xcode: `flutter build ipa` with the same option.

## Sign Android releases

Create a key once and keep a backup. Without the same key, installed apps cannot be
updated.

```bash
keytool -genkey -v -keystore android/app/upload-keystore.jks \
  -keyalg RSA -keysize 2048 -validity 10000 -alias upload
cp android/key.properties.example android/key.properties
```

Fill in the passwords in `android/key.properties`. Both files are ignored by Git. On a
build server, set `ANDROID_KEYSTORE_PATH`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD` and `ANDROID_STORE_PASSWORD` instead. Without a key the release
build is unsigned; it is never signed with the debug key.
