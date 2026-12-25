# Contributing to the mobile app

The general process is described in the [contributing guide](../../CONTRIBUTING.md)
of the repository. [README.md](README.md) explains how to configure and run the
app.

Before you open a pull request, run in `apps/mobile`:

```bash
dart run build_runner build --delete-conflicting-outputs
dart format lib test
flutter analyze
flutter test
```

- Institution names, people, domains and register number formats never go into the
  code. Read them from `OrgSettingsProvider`.
- Check access with `UserProvider.access`, which reflects what the database
  allows. The database enforces the same rules.
- Never compile a server secret into the app. Calls that need one go through the
  web app.
