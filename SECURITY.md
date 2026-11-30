# Security

Report suspected exposure privately to the repository owner. Include the affected component and a concise description. Omit actual credentials, student information and precise bus coordinates from public issues.

## Account and location boundaries

Supabase sessions use Android-backed Expo SecureStore. The client configuration accepts an HTTPS project URL and an `sb_publishable_` key. Only school provisioning creates memberships and bus assignments. User-editable profile metadata grants no permissions. PostgreSQL RLS and guarded functions enforce school isolation, assigned driver writes and active-trip location consent.

The demo uses locally saved fictional display names. Its bus positions and trip events stay on the device, and it never requests GPS permission. The hosted migration retains only the most recent authorized fix and deletes it when sharing stops or the trip ends. Establish production retention, membership offboarding and device policies before piloting.

## Repository audit

The V2 review covered tracked paths and all reachable history from both project branches, Expo and EAS settings, Supabase migrations, CI, package scripts and documentation. Filename searches covered generated files, environment files and signing artifacts. Pattern checks covered common GitHub tokens, Supabase secret keys, JWTs, private key headers and credential-bearing PostgreSQL URLs. No matching committed secret or signing artifact was found in the scanned history. Pattern checks provide limited coverage of unknown credential formats.

Git ignores local environment files, signing keys, credentials, logs and generated projects and binaries. The tracked `.env.example` contains empty values. If exposure is suspected, revoke and rotate the credential with the service owner and review access logs before remediation. Preserve Git history unless separately authorized.

## Dependency audit

See [TESTING.md](TESTING.md) for the audit count and the Expo compatibility tradeoffs.
