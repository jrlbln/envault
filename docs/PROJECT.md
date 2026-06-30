# enVault Project Documentation

## Product Summary

enVault is a CLI-first secure `.env` backup, restore, sharing, and team collaboration tool.

The core promise:

```txt
Never lose your project .env again.
```

The primary workflow should feel like:

```bash
git clone repo
cd repo
envault login
envault project use gauntlet
envault pull dev
npm run dev
```

The web app is secondary. It exists to manage projects, teams, permissions, audit logs, share codes, and environment values.

## Brand And Package Names

```txt
Product: enVault
CLI command: envault
NPM package: @bln/envault
```

## Current Architecture

This repo currently uses npm workspaces:

```txt
envault/
  apps/
    web/
  packages/
    cli/
    shared/
  supabase/
    functions/
    migrations/
```

### `apps/web`

Next.js 16 App Router dashboard shell.

Current status:

- Static dashboard shell only.
- No Supabase Auth yet.
- No database reads or writes yet.
- Uses Tailwind CSS 4.
- Remote Google font loading was removed so builds work offline.

Run it:

```bash
npm run dev --workspace apps/web
```

### `packages/cli`

Node.js TypeScript CLI package.

Package name:

```txt
@bln/envault
```

Binary:

```txt
envault
```

Current implementation uses local mock storage. It does not call Supabase yet.

Build it:

```bash
npm run build --workspace @bln/envault
```

Run it after building:

```bash
node packages/cli/dist/index.js --help
```

Link it locally:

```bash
npm link --workspace @bln/envault
envault --help
```

### `packages/shared`

Shared TypeScript types and utilities.

Current exports include:

- `EnvaultConfig`
- `LinkedProject`
- `RepoConfig`
- `AuthSession`
- `VaultProject`
- `VaultEnvironment`
- `VaultSnapshot`
- `ParsedEnvFile`
- `parseEnvFile`
- `formatEnvFile`
- `countEnvValues`
- `createEmptyConfig`
- `createEmptyVault`

Build it:

```bash
npm run build --workspace @bln/envault-shared
```

Test it:

```bash
npm run test --workspace @bln/envault-shared
```

### `supabase`

Placeholder structure for the real backend.

Planned:

- SQL migrations in `supabase/migrations`.
- Edge Functions in `supabase/functions`.
- Sensitive operations such as push, pull, reveal, export, share, and redeem should live in Edge Functions.

## Current CLI Behavior

### Auth

`envault login` creates a local mock session.

```bash
envault login
envault login --email joe@example.com
```

Session file:

```txt
~/.envault/auth.json
```

`envault logout` removes the local session.

`envault whoami` prints the current mock user or login instructions.

### Project Linking

Add a project:

```bash
envault project add gauntlet
```

Use a project:

```bash
envault project use gauntlet
```

List projects:

```bash
envault project list
```

Show current project:

```bash
envault project current
```

Global config file:

```txt
~/.envault/config.json
```

Example:

```json
{
  "activeProject": "gauntlet",
  "projects": {
    "gauntlet": {
      "projectId": "project_gauntlet",
      "defaultEnv": "dev",
      "defaultFile": ".env"
    }
  }
}
```

### Repo Init

Link the current repo:

```bash
envault init
```

Non-interactive example:

```bash
envault init --project gauntlet --yes
```

With a default file:

```bash
envault init --project gauntlet --yes --file .env.local
```

With environment-specific files:

```bash
envault init \
  --project gauntlet \
  --map dev=.env.dev \
  --map staging=.env.staging \
  --map production=.env.production
```

Repo config file:

```txt
.envault.json
```

This file is safe to commit because it stores metadata only.

Example repo config:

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

### Project Resolution

For `push` and `pull`, the CLI resolves the project in this order:

1. Use `.envault.json` from the current repo or parent directories.
2. Otherwise use `activeProject` from `~/.envault/config.json`.
3. If neither exists, print instructions to run `envault init` or `envault project use <project>`.

### Push

Save an environment:

```bash
envault push dev
```

If `.envault.json` has a file mapping, `push` uses it automatically:

```bash
envault push dev          # reads .env.dev
envault push staging      # reads .env.staging
envault push production   # reads .env.production
```

Use a specific file override:

```bash
envault push staging --file .env.staging
```

Current mock behavior:

- Requires login.
- Resolves the project.
- Reads the env file.
- Parses key-value pairs.
- Stores values under `~/.envault/mock-vault.json`.
- Increments the environment version.
- Prints count and version.

### Pull

Restore an environment:

```bash
envault pull dev
```

If `.envault.json` has a file mapping, `pull` uses it automatically:

```bash
envault pull dev          # writes .env.dev
envault pull staging      # writes .env.staging
envault pull production   # writes .env.production
```

Write to a specific file override:

```bash
envault pull staging --out .env.staging
```

Overwrite without prompting:

```bash
envault pull dev --force
```

Current mock behavior:

- Requires login.
- Resolves the project.
- Reads values from `~/.envault/mock-vault.json`.
- Writes `.env` formatted output.
- Asks before overwriting unless `--force` is used.

## Env File Parsing

The shared parser currently handles:

- Blank lines.
- Comment lines.
- `export KEY=value`.
- Unquoted values.
- Single-quoted values.
- Double-quoted values.
- Empty values.
- Inline comments after unquoted values when written as `value # comment`.

Invalid env key names are skipped.

## Security Model

### Current Mock MVP

The current mock CLI is not production-secure. It is designed to validate workflow only.

Current mock limitations:

- Secret values are stored locally in plaintext JSON.
- There is no real authentication.
- There is no encryption.
- There are no permissions.
- There are no audit logs.
- There are no network calls.

### Target MVP

The production MVP should use:

- Supabase Auth.
- Supabase Postgres.
- Supabase RLS.
- Supabase Edge Functions for sensitive operations.
- AES-256-GCM encryption in Edge Functions.
- Server-only encryption key.
- Audit logs for sensitive actions.

Secret values must not be decrypted directly in the browser.

Sensitive operations should go through Edge Functions:

```txt
envault push
envault pull
envault share
envault redeem
secret reveal
secret export
secret encryption
secret decryption
audit logging
```

## Target Data Model

Planned Supabase tables:

```txt
profiles
workspaces
workspace_members
projects
project_members
environments
secret_keys
secret_values
secret_versions
share_codes
audit_logs
cli_sessions
```

Default environments for every project:

```txt
dev
staging
prod
```

Supported custom environments:

```txt
qa
preview
local
client-demo
uat
demo
```

## Target Permissions

Initial roles:

```txt
Owner
Admin
Editor
Viewer
```

Role behavior:

- Owner: full access, manage project, delete project, manage members, push/pull envs, create share codes.
- Admin: manage members, push/pull envs, edit env values, create share codes.
- Editor: push/pull envs and edit env values, cannot manage members.
- Viewer: pull/view envs only.

Future role expansion:

- Environment-level permissions.
- Dev only.
- Staging only.
- Prod only.
- Dev plus staging.
- All environments.

## Target Edge Functions

Auth and CLI:

```txt
POST /functions/v1/cli-auth-start
POST /functions/v1/cli-auth-complete
POST /functions/v1/cli-auth-logout
GET  /functions/v1/cli-me
```

Projects:

```txt
GET  /functions/v1/cli-projects
POST /functions/v1/cli-project-add
GET  /functions/v1/cli-project-current
```

Secrets:

```txt
POST /functions/v1/env-push
POST /functions/v1/env-pull
POST /functions/v1/env-compare
```

Share codes:

```txt
POST /functions/v1/share-create
POST /functions/v1/share-redeem
POST /functions/v1/share-revoke
```

Audit logs:

```txt
GET /functions/v1/audit-logs
```

## Target Share Code Behavior

`envault share dev` should create a temporary, view-only share code.

Important rules:

- Generate a high-entropy token.
- Store only a hash of the token.
- Set expiration.
- Set max uses.
- Support revocation.
- Record audit logs.
- Never store env values in the share code itself.

Redeem:

```bash
envault redeem ENVAULT-K82M-LQ91-ZZ4A
```

## Target Compare Behavior

Command:

```bash
envault compare dev staging
```

Output should show missing keys across environments:

```txt
KEY                    dev     staging
FIREBASE_PROJECT_ID    yes     yes
STRIPE_SECRET_KEY      yes     yes
TWILIO_AUTH_TOKEN      yes     no
RESEND_API_KEY         yes     yes
```

## Development Commands

Install:

```bash
npm install
```

Run all builds:

```bash
npm run build
```

Typecheck:

```bash
npm run typecheck
```

Test:

```bash
npm run test
```

Lint:

```bash
npm run lint
```

Run web:

```bash
npm run dev --workspace apps/web
```

Build CLI:

```bash
npm run build --workspace @bln/envault
```

Run CLI:

```bash
node packages/cli/dist/index.js --help
```

## Suggested Next Implementation Order

1. Supabase migration for core tables.
2. RLS policies.
3. Edge Function helper layer.
4. AES-256-GCM encryption utilities.
5. `env-push` Edge Function.
6. `env-pull` Edge Function.
7. CLI API client.
8. Browser-based CLI login.
9. Web auth.
10. Dashboard project/environment UI.
11. Share codes.
12. Environment compare.
13. Version history and rollback.

## Acceptance Criteria For The Real MVP

The real MVP is done when:

- A user can create/log into an account.
- A user can create a workspace and project.
- Every project automatically gets `dev`, `staging`, and `prod`.
- A user can run `envault login`.
- A user can run `envault init`.
- A user can run `envault push dev`.
- A user can delete their local repo or `.env`.
- A user can clone the repo again and run `envault pull dev`.
- The restored `.env` matches the saved project/environment.
- Secret values are encrypted at rest.
- Secret values are only decrypted through the trusted backend.
- Push/pull actions are permission-checked and audit-logged.
