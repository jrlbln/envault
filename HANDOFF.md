# enVault Handoff

Last updated: 2026-06-30

## Current Status

enVault is in the first MVP milestone: a local/mock CLI workflow that proves the core product promise before Supabase is wired in.

Implemented:

- npm workspace monorepo.
- Next.js dashboard shell in `apps/web`.
- CLI package in `packages/cli` named `@bln/envault`.
- Shared TypeScript package in `packages/shared`.
- Placeholder Supabase structure in `supabase/functions` and `supabase/migrations`.
- Local/mock CLI persistence using files under `~/.envault`.
- Repo project metadata using `.envault.json`.
- Repo environment-to-file mappings such as `dev -> .env.dev`.
- Basic env parsing, formatting, tests, and CLI smoke behavior.

The current MVP proves:

```bash
envault login
envault project add gauntlet
envault project use gauntlet
envault init --map dev=.env.dev --map staging=.env.staging --map production=.env.production
envault push dev
envault pull dev
```

## Repository Shape

```txt
apps/web
  Next.js 16 App Router dashboard shell

packages/cli
  @bln/envault CLI package

packages/shared
  shared env parser, formatter, config types, and vault types

supabase/functions
  placeholder for Edge Functions

supabase/migrations
  placeholder for database migrations
```

## Implemented Commands

```bash
envault login
envault logout
envault whoami

envault project add <project>
envault project use <project>
envault project list
envault project current

envault init
envault push <environment>
envault pull <environment>
```

## Current Local Storage

The mock CLI writes local files outside the repo:

```txt
~/.envault/config.json
~/.envault/auth.json
~/.envault/mock-vault.json
```

The repo-level project link is:

```txt
.envault.json
```

`.envault.json` contains safe metadata only:

```json
{
  "project": "gauntlet",
  "projectId": "project_gauntlet",
  "defaultEnv": "dev",
  "defaultFile": ".env",
  "files": {
    "dev": ".env.dev",
    "staging": ".env.staging",
    "production": ".env.production"
  }
}
```

## Verification Completed

These commands passed after implementation:

```bash
npm run build
npm run typecheck
npm run test
npm run lint
```

Manual smoke flow also passed using a temporary HOME and temporary repo:

```bash
envault login --email joe@example.com
envault project add gauntlet
envault project use gauntlet
envault init --project gauntlet --yes --file .env.test --map dev=.env.test
envault push dev
envault pull dev --out .env.restored --force
envault project current
envault project list
```

The Next dev server was started successfully at:

```txt
http://localhost:3000
```

## Known Notes

- `npm install` required network access to install `commander`.
- `npm install` reported 2 moderate audit findings. `npm audit fix --force` was not run because it may introduce breaking changes.
- Next/Turbopack build and dev server needed elevated execution in this environment because sandboxed process/port binding was blocked.
- The web app intentionally does not implement auth, Supabase, project CRUD, or secret reveal yet.
- The CLI currently stores mock secrets in local plaintext JSON because this milestone is not the real secure backend. Do not treat the local mock vault as production security.
- `envault init` supports repeatable `--map environment=file`; `push` and `pull` infer files from that mapping unless `--file` or `--out` is provided.

## Next Work

1. Add Supabase local development setup.
2. Create the first database migration:
   - `profiles`
   - `workspaces`
   - `workspace_members`
   - `projects`
   - `project_members`
   - `environments`
   - `secret_keys`
   - `secret_values`
   - `secret_versions`
   - `share_codes`
   - `audit_logs`
   - `cli_sessions`
3. Add RLS policies for workspace/project membership and role access.
4. Build Supabase Edge Function shared helpers:
   - JWT/session verification
   - permission checks
   - audit logging
   - AES-256-GCM encryption/decryption
   - input validation
5. Replace mock CLI push/pull with real API calls:
   - `env-push`
   - `env-pull`
6. Implement browser-based CLI login:
   - `cli-auth-start`
   - `cli-auth-complete`
   - `cli-me`
   - `cli-auth-logout`
7. Add dashboard auth with Supabase Auth.
8. Add workspace/project/environment management UI.
9. Add share codes:
   - create
   - redeem
   - revoke
   - expiration
   - max uses
10. Add `envault compare <env-a> <env-b>`.

## Recommended Immediate Next Milestone

Build the Supabase schema and Edge Function foundation before expanding the dashboard. The CLI is the main product experience, and the next highest-value proof is replacing local mock storage with real encrypted push/pull.
