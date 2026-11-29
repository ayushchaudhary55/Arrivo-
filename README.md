# Arrivo

**Know when. Know where.**

Arrivo is an Android-first school bus arrival demo. A parent sees the assigned stop's estimate and a recommendation based on walking time. The driver or attendant can advance the route and report delays. The school view shows the same trip and downstream arrivals.

## Try the demo

With Node.js 24 and npm, run:

```sh
npm ci
npx expo start
```

Open the project in a compatible Expo Go Android client or build the standalone preview using [DEPLOYMENT.md](DEPLOYMENT.md). In the app choose **Driver → Start demo trip**, then switch to **Parent**. The demo uses one synthetic bus and runs without a backend, API keys, or GPS permissions. A separately configured school screen supports provisioned sign-in, authenticated assignments and driver updates. See [DEPLOYMENT.md](DEPLOYMENT.md) for setup and [FEATURE_STATUS.md](FEATURE_STATUS.md) for verification status.

## Project documentation

| Area | Files |
| --- | --- |
| Product and delivery | [PRD](PRD.md), [Feature status](FEATURE_STATUS.md), [Design system](DESIGN_SYSTEM.md) |
| Implementation | [Architecture](ARCHITECTURE.md), [Database](DATABASE.md), [API](API_DOCUMENTATION.md), [Code walkthrough](CODE_WALKTHROUGH.md) |
| Learning | [Beginner guide](BEGINNER_GUIDE.md), [Interview questions](INTERVIEW_QUESTIONS.md), [Practice tasks](PRACTICE_TASKS.md) |
| Verification | [Testing](TESTING.md), [Deployment](DEPLOYMENT.md) |

## Privacy and consent

Use only synthetic profiles in this preview. Simulated sharing requires confirmation during an active trip and can be paused or stopped. The demo stores walking and buffer preferences locally. Trip data is held in memory. A production deployment needs school-approved membership, explicit operator consent, a disclosure covering audience and retention, and a way to revoke access. Precise vehicle location requires authorized device measurements.
