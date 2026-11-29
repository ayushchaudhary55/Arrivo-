# Testing

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run export:android -- --max-workers 2
```

Domain tests cover planned ETA propagation, checkpoint reanchoring, manual attribution and reset, elapsed estimates, consent, pause/end, freshness boundaries and departure recommendations.

For an Android smoke test, start a demo trip, inspect the parent's estimate, change walking and buffer values, send a simulated sample, report a delay, reach the assigned stop, pause and end. Restart and verify that preferences persist and trip state resets. Wait 91 seconds after a sample to check the stale label.

In a disposable Supabase project, provision two synthetic schools and separate principals. Verify cross-school and unassigned reads, direct trip write denial, write retries, paused and stale positions, and assignment revocation before any rollout.
