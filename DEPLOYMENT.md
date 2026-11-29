# Deployment

A standalone Android preview uses EAS cloud build. Android Studio is optional for the cloud build. Run these from the repo with Node.js 24 and an Expo account.

```sh
npm ci
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Complete Android signing when EAS prompts for it. After a successful build, download the APK from the build page and install it on a test device. Run the smoke test in [TESTING.md](TESTING.md). Publish only the verified file, for example with `gh release create v0.1.0-preview /path/to/arrivo.apk --prerelease --title "Arrivo Android preview"`.

For backend integration, link a disposable Supabase project using `npx supabase link --project-ref PROJECT_REF` and apply the migration with `npx supabase db push`. Provision synthetic users and relationships through a trusted server path. The mobile demo runs without Supabase credentials. Android bundle export is a packaging check. A cloud build and device install are separate verification steps.
