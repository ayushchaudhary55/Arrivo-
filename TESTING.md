# Testing

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run test:database
npm run export:android -- --max-workers 2
```

Domain tests cover planned ETA propagation, checkpoint reanchoring, manual attribution and reset, elapsed estimates, consent, pause/end, freshness boundaries and departure recommendations.

For an Android smoke test, start a demo trip, inspect the parent's estimate, change walking and buffer values, send a simulated sample, report a delay, reach the assigned stop, pause and end. Restart and verify that preferences persist and trip state resets. Wait 91 seconds after a sample to check the stale label.

The database check applies the migration to embedded PostgreSQL with synthetic Supabase role and identity fixtures. It tests school isolation, assignment checks, consent, position freshness, manual attribution and retries.

In a disposable Supabase project, provision two synthetic schools and separate principals. Verify cross-school and unassigned reads, direct trip write denial, write retries, paused and stale positions, and assignment revocation before any rollout. Sign in to the configured mobile screen with each synthetic role, run driver actions in one session and verify assignment-scoped refresh in another. Turn off networking and check that a disconnected snapshot stops displaying actionable ETAs and coordinates.

## V2 Windows and Android checklist

1. Fresh-install or clear app data. Confirm the welcome screen opens. Complete demo onboarding, restart the app and verify the same profile opens automatically.
2. Select each city and confirm the two school options. Select a school and compare the three buses in the School view.
3. Start one bus. Confirm its next stop, retry the same stop action, and check that the second bus remains idle. Verify downstream ETAs and the timestamp in Parent.
4. Publish a delay, pause and resume, skip a stop with a reason and complete the last stop. Review counts and ETA visibility. Confirm reset affects the selected bus only.
5. In a hosted test project, exercise signup confirmation, sign-in, restart, logout, expired and revoked sessions, email recovery and isolation using synthetic users from two schools.
6. Verify Android keyboard, accessibility labels and screen scaling. Install the standalone APK before claiming device verification.

`npm run test:database` covers both migrations with embedded PostgreSQL. It cannot simulate hosted SMTP, Android SecureStore or multiple physical devices.

## Dependency audit

The initial V2 audit on the unchanged Expo SDK 54 line reported 18 findings (13 moderate, five high). The app applies a targeted PostCSS override within major version 8 and verifies asset export on the installed dependency graph. Expo Router's query-string and decoder dependencies, Expo tooling's glob and minimatch, and Metro's image parser can require dependency API changes or an Expo SDK migration. Keep that upgrade separate from the existing SDK 54 preview.

After the override, the registry reported 17 findings (13 moderate, four high, zero critical). The direct dependency entries are Expo, Expo Router, Expo Linking and Expo Splash Screen through affected dependency paths. The Router decoder is reachable in URL handling. Glob, minimatch and image-size apply to bundling or project tooling. The audit's automatic remedies propose incompatible Expo or Router major changes. The SDK remains on Expo 54, and this preview still carries the reported advisories. Historical local Node 22.19 Expo launch was reported by the project owner. The domain suite was rerun on Node 22.19.0 and 24.22.3.
