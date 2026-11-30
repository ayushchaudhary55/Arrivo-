# Arrivo

**Know when. Know where.**

Arrivo is an Android-first school bus arrival app. Guardians can see stop-level estimates and decide when to leave home. An attendant advances the route one stop at a time, and the school can monitor its fleet.

## Offline demo

Install Node.js 22.19 or Node.js 24, then run:

```sh
npm ci
npx expo start --clear
```

Open the project in a compatible Expo Go Android client. Choose **Explore offline demo** and select a fictional profile, city, school, bus and stop. In **Driver**, start a trip. Check **Parent** for the ETA and departure time. Confirm a stop in **Driver** to advance automatically, or select **School** to compare all three buses. The last stop completes the trip.

The catalog includes Hathras, Mathura, Agra and Aligarh, with two illustrative schools per city, three fictional buses per school and five drop-offs per bus. All routes are simulations. No school affiliation is implied.

## School accounts

With a configured Supabase project, Arrivo supports school account sign-in, signup, email-code password recovery and encrypted Android session storage. School staff provision roles and assignments. The demo needs no account, keys, device location permissions or backend. Demo profiles and walking preferences are saved locally. Simulated trips reset when the process restarts.

| Topic | Documentation |
| --- | --- |
| Product | [Requirements](PRD.md), [feature status](FEATURE_STATUS.md), [design system](DESIGN_SYSTEM.md) |
| Engineering | [Architecture](ARCHITECTURE.md), [database](DATABASE.md), [API](API_DOCUMENTATION.md), [security](SECURITY.md) |
| Learning | [Beginner guide](BEGINNER_GUIDE.md), [walkthrough](CODE_WALKTHROUGH.md), [interview demo](INTERVIEW_QUESTIONS.md), [practice](PRACTICE_TASKS.md) |
| Delivery | [Testing](TESTING.md), [EAS and Windows setup](DEPLOYMENT.md) |

See [DEPLOYMENT.md](DEPLOYMENT.md) for the standalone APK build. Use only synthetic records in the preview. A school rollout needs hosted verification, a consent and retention policy and operator training.
