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
