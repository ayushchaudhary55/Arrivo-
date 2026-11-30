# Deployment

## Windows and Expo Go

In PowerShell, clone the repository and launch Expo:

```powershell
git clone https://github.com/ayushchaudhary55/Arrivo-.git D:\Arrivo\Arrivo
Set-Location D:\Arrivo\Arrivo
node --version
npm ci
npx expo start --clear
```

Use Node 22.19 or Node 24. Scan the Expo QR code with a compatible Android Expo Go installation on the same network. The standalone APK embeds the demo bundle and can run independently.

## School project

Use a disposable Supabase project first. Link and apply both migrations:

```powershell
npx supabase login
npx supabase link --project-ref PROJECT_REF
npx supabase db push
Copy-Item .env.example .env.local
```

Populate the HTTPS project URL and `sb_publishable_` key in `.env.local`. Enable email/password authentication. If enabling public registration, require email confirmation. Signup saves an identity and self-reported account details. The requested role, city and school are profile metadata. Staff must provision memberships and assignments in a trusted administrative workflow. Use a confirmation template that lets the user confirm through their browser and then sign in again in the app. In the **Reset Password** email template, include `{{ .Token }}` as the recovery code. Ensure configured SMTP can deliver to your test address. Never use a service key in the public app configuration.

## EAS APK

Android Studio is optional for EAS cloud build. From the repo, with access to an Expo project and free build quota:

```powershell
npm ci
npx eas-cli@latest login
npx eas-cli@latest init
npx eas-cli@latest build --platform android --profile preview
```

Select the intended Expo project and authorize signing in EAS when prompted. Download the APK from the successful build page. Install it, run the Android smoke test and open it with networking disabled to verify the embedded demo. Publish only the verified artifact with `gh release create v0.2.0-preview /path/to/arrivo.apk --prerelease --title "Arrivo V2 Android preview"`. Keep credentials and APKs out of Git.

## Download a ZIP instead of using Git

```powershell
Set-Location D:\Arrivo
Invoke-WebRequest -Uri 'https://github.com/ayushchaudhary55/Arrivo-/archive/refs/heads/main.zip' -OutFile Arrivo-main.zip
Expand-Archive -Path Arrivo-main.zip -DestinationPath .
Set-Location .\Arrivo--main
code .
npm.cmd ci
npx.cmd expo start --clear
```

Leave the environment file unset for demo mode. Select **Explore offline demo**, save a fictional profile and use **Driver**, **Parent** and **School** to view the same trip. In a second PowerShell window at the project root, run `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd test` and `npm.cmd run test:database`. Use `npx.cmd` in place of `npx` in the EAS commands if your PowerShell policy blocks script shims.
