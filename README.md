# Karis

Invite-only platform for generating, reviewing and publishing YouTube Community posts.

> **Status: Full application routes implemented; external integrations require project credentials.**
> Read `docs/ARCHITECTURE.md` and `docs/DESIGN-SYSTEM.md` before approving the build.

## Stack

Next.js 16 (App Router, Turbopack) · React 19 · TypeScript · Tailwind CSS v4 · Prisma + Neon (Phase 3) ·
Auth.js v5 (Phase 3) · Inngest (Phase 8) · Gemini (Phase 6) · YouTube Data API (Phase 9) · Yarn 1

## Run

```bash
yarn install
yarn dev          # http://localhost:3000 — design reference page
yarn build        # production build + typecheck
yarn typecheck
```

### First administrator

After applying Prisma migrations to the target database, run `yarn admin:bootstrap` in an interactive terminal. It creates a verified admin only when the `User` table is empty; it does not print or store the entered password in plaintext. For production, point `DIRECT_URL` at the production database and carefully confirm the displayed database target.

`/` currently renders the **design reference** (type scale, tokens, controls, statuses, the review-screen
composition, empty/error states) so the visual direction can be reviewed before pages are built.
It is `noindex` and will be replaced by the marketing page in Phase 4.

## Docs

| File | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | Layers, folder structure, data model, auth/YouTube/generation/approval/publishing flows, scheduling, idempotency, env vars, service setup, deployment, open questions |
| `docs/DESIGN-SYSTEM.md` | Tokens, type scale, spacing, components, motion, a11y, copy voice |
| `.env.example` | Every variable the finished app needs (values intentionally empty) |

## Roadmap (from `prompt.md`)

| Phase | Prompts | State |
|---|---|---|
| Planning | 1, 2 | ✅ docs + tokens + reference page |
| Foundation | 3, 4 | ⬜ schema, auth, shell |
| Core | 5, 6, 7 | ⬜ strategies, generation, review |
| Automation | 8, 9 | ⬜ Inngest, YouTube |
| Finishing | 10, 11, 12 | ⬜ settings/admin, audit, production |

## Hard rules carried through every phase

- Every query is scoped by the session's `userId`; IDs never come from the client.
- Approval is explicit, stored with a content hash, and re-verified before **every** publish attempt.
- Editing an approved post revokes its approval.
- OAuth tokens are AES-256-GCM encrypted at rest and never serialized to the client.
- Background jobs read the database as the source of truth and claim posts atomically (no double publish).
- No YouTube community-post access ⇒ manual publishing only, clearly labelled. Nothing is ever marked
  published without a confirmed API response or an explicit user confirmation.
# karis
