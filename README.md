# enVault

enVault is a CLI-first secure `.env` backup and restore tool for developers and
teams.

The MVP in this repo currently proves the local workflow with mock storage:

```bash
envault login
envault project add gauntlet
envault project use gauntlet
envault init --map dev=.env.dev --map staging=.env.staging --map production=.env.production
envault push dev
envault pull dev
```

## Repository

```txt
apps/web          Next.js dashboard shell
packages/cli      @bln/envault CLI
packages/shared   shared env parser, formatting, and types
supabase          future functions and migrations
```

## Development

Install dependencies:

```bash
npm install
```

Build everything:

```bash
npm run build
```

Run checks:

```bash
npm run typecheck
npm run test
```

Run the web app:

```bash
npm run dev --workspace apps/web
```

Run the CLI locally after building:

```bash
node packages/cli/dist/index.js --help
```

Or link it for manual testing:

```bash
npm link --workspace @bln/envault
envault --help
```

## Local MVP Storage

The mock CLI writes safe local state outside the repo:

```txt
~/.envault/config.json
~/.envault/auth.json
~/.envault/mock-vault.json
```

Repo metadata is written to `.envault.json`. It does not contain secret values.

## Environment File Mapping

By default, enVault uses `.env`. For repos that use separate files, map each
environment during init:

```bash
envault init \
  --map dev=.env.dev \
  --map staging=.env.staging \
  --map production=.env.production
```

Then these commands automatically use the mapped files:

```bash
envault push dev          # reads .env.dev
envault push staging      # reads .env.staging
envault push production   # reads .env.production

envault pull dev          # writes .env.dev
envault pull staging      # writes .env.staging
envault pull production   # writes .env.production
```

Command-line file overrides still win:

```bash
envault push staging --file .env.client-demo
envault pull staging --out .env.restore --force
```

## Documentation

- [Handoff](./HANDOFF.md)
- [Project documentation](./docs/PROJECT.md)
