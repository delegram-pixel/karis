# Karis — Architecture & Implementation Plan

> Multi-user, invite-only platform for generating and publishing YouTube Community posts.
> Status: **Draft for review** · Phase 1 of 12 · Nothing below is implemented yet except the design scaffold.

---

## 0. Product summary & non-goals

**What it does.** An operator invites a creator → creator verifies email → connects a YouTube channel → writes content strategies → the system generates draft posts on a schedule → the creator approves/edits them → approved posts are published at the chosen time (API when the project has access, otherwise a copy-and-confirm manual flow).

**Non-goals (deliberately excluded).**
- No public self-registration, no social login.
- No unofficial YouTube endpoints, no browser automation, no scraping.
- No multi-channel-per-post fan-out, no team workspaces, no billing.
- No analytics beyond what the database already knows.

**Working name:** Karis (change freely; it only appears in copy + package name).

---

## 1. Application architecture

```
┌──────────────────────────── Vercel (Next.js 16, App Router) ────────────────────────────┐
│                                                                                          │
│  RSC pages ──► server/services/*  ──► prisma ──► Neon Postgres (pooled)                  │
│      │              │                                                                    │
│  Server Actions ────┘                                                                    │
│                                                                                          │
│  Route handlers:  /api/auth/[...nextauth]   /api/inngest   /api/youtube/callback          │
│                                                                                          │
└───────────────┬───────────────────────────────┬──────────────────────────────────────────┘
                │ serve()                       │ HTTPS
                ▼                               ▼
        Inngest Cloud                    Gemini API · YouTube Data API · Resend
```

**Layers, and the rule for each:**

| Layer | Location | Rule |
|---|---|---|
| Routes / UI | `src/app/**` | RSC reads data; Server Actions mutate. No business logic here. |
| Actions | `src/server/actions/*` | `requireUser()` → zod parse → call service. Never trusts client IDs. |
| Services | `src/server/services/*` | All business rules, ownership checks, state transitions. Pure-ish, unit-testable. |
| Data | Prisma + `src/lib/db.ts` | Only place that talks SQL. |
| Integrations | `src/lib/{gemini,youtube,email}/*` | Behind small interfaces so they can be swapped/mocked. |
| Jobs | `src/inngest/functions/*` | Thin wrappers: load DB state → call the *same* services as the UI. |

**Critical invariant:** background jobs and UI call the **same service functions**. There is no "job-only path" that skips approval checks.

**Runtime split.** Node runtime for everything that touches Prisma/crypto/Google SDKs (`export const runtime = "nodejs"` on those handlers). No Edge middleware doing DB work — middleware only reads the JWT cookie and redirects.

---

## 2. Folder structure

```
karis/
├── docs/
│   ├── ARCHITECTURE.md          ← this file
│   └── DESIGN-SYSTEM.md
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── app/
│   │   ├── layout.tsx           ← fonts, theme, providers
│   │   ├── globals.css          ← Tailwind v4 @theme tokens
│   │   ├── (marketing)/page.tsx
│   │   ├── (auth)/
│   │   │   ├── login/ register/ verify-email/ forgot-password/ reset-password/
│   │   │   └── layout.tsx       ← split editorial auth shell
│   │   ├── (app)/
│   │   │   ├── layout.tsx       ← shell: sidebar, topbar, channel switcher
│   │   │   ├── overview/ strategies/ generator/ review/ schedule/ channels/ settings/
│   │   │   └── admin/{invitations,users}/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── inngest/route.ts
│   │   │   └── youtube/callback/route.ts
│   │   └── design/page.tsx      ← living design-system reference (dev only)
│   ├── components/
│   │   ├── ui/                  ← primitives: button, input, select, dialog, badge, toast…
│   │   ├── shell/               ← sidebar, topbar, channel-switcher, user-menu
│   │   ├── posts/ strategies/ channels/
│   │   └── states/              ← empty, loading, error
│   ├── lib/
│   │   ├── db.ts                ← Prisma singleton
│   │   ├── auth/                ← auth.ts, require-user.ts, tokens.ts, password.ts
│   │   ├── crypto.ts            ← AES-256-GCM seal/open, sha256 hash
│   │   ├── validation/          ← zod schemas shared by actions + jobs
│   │   ├── gemini/ email/ youtube/
│   │   └── config.ts            ← typed env access (fails fast at boot)
│   ├── server/
│   │   ├── actions/             ← "use server" mutations
│   │   └── services/            ← auth, invitations, channels, strategies, generation, review, publishing
│   ├── inngest/
│   │   ├── client.ts
│   │   └── functions/           ← generate.ts, publish.ts, scans.ts
│   └── middleware.ts
├── tests/                       ← vitest unit + service tests
└── .env.example
```

---

## 3. Data model

```
User 1───n Invitation (invitedBy)      User 1───n Channel
User 1───n ContentStrategy 1───n Post     Channel 1───n Post
ContentStrategy 1───n GenerationRun      Post 1───n PublishingAttempt
User 1───n Notification                  User 1───n AuditLog
```

### Entities (final field set; auth tables omitted here)

**User** — `id`, `username` (unique, 3–24 `[a-z0-9_-]`), `email` (unique, citext), `emailVerified`, `passwordHash`, `role` (`USER|ADMIN`), `status` (`ACTIVE|SUSPENDED`), `timezone`, `dailyGenerationLimit`, `sessionVersion`, `createdAt`, `updatedAt`

- `sessionVersion` is incremented on password change / suspension / role change → invalidates existing JWTs on next request.

**Invitation** — `id`, `email`, `tokenHash` (unique, sha256), `invitedById`, `expiresAt` (default +7d), `acceptedAt?`, `acceptedByUserId?`, `revokedAt?`, `note?`, `createdAt`

**Channel** — `id`, `userId`, `youtubeChannelId` (unique per user), `channelName`, `channelHandle`, `avatarUrl`, `accessTokenSealed`, `refreshTokenSealed`, `scope`, `tokenExpiresAt`, `status` (`CONNECTED|NEEDS_RECONNECT|DISCONNECTED`), `connectedAt`, `lastSyncedAt?`

- Tokens stored **encrypted at rest** (AES-256-GCM), column names end in `Sealed`, never selected by any API layer read.

**ContentStrategy** — `id`, `userId`, `channelId`, `name`, `description`, `instructions` (text), `tone` (enum), `categories` (string[]), `hashtags` (string[]), `mentions` (string[], validated `@handle`), `generationFrequency` (`MANUAL|DAILY|EVERY_6H|WEEKLY`), `postsPerRun` (1–3), `nextRunAt?`, `lastGeneratedAt?`, `isActive`, `createdAt`, `updatedAt`, soft `deletedAt?`

**Post** — `id`, `userId`, `channelId`, `strategyId?`, `content`, `mentions` (string[], publishing metadata — never in the body), `status` (enum below), `scheduledAt?`, `approvedAt?`, `approvedByUserId?`, `publishingMethod?` (`API|MANUAL`), `publishedAt?`, `youtubePostId?` (unique when set), `errorMessage?`, `failureKind?` (`RETRYABLE|PERMANENT`), `publishClaimId?`, `publishClaimExpiresAt?`, `publishAttemptCount`, `createdAt`, `updatedAt`

**GenerationRun** — `id`, `strategyId`, `userId`, `postId?`, `trigger` (`SCHEDULED|MANUAL`), `status` (`PENDING|SUCCEEDED|FAILED`), `model`, `inputTokens?`, `outputTokens?`, `latencyMs?`, `errorCode?`, `errorMessage?`, `createdAt`

**PublishingAttempt** — `id`, `postId`, `attemptNo`, `method` (`API|MANUAL`), `idempotencyKey` (unique), `status` (`STARTED|SUCCEEDED|FAILED|ABANDONED`), `httpStatus?`, `errorCode?`, `errorMessage?`, `youtubePostId?`, `startedAt`, `finishedAt?`

**Supporting:** `Notification`, `AuditLog`, `EmailVerificationToken` (hashed, single-use, 24h), `PasswordResetToken` (hashed, single-use, 1h), Auth.js `Account/Session/VerificationToken` if adapter tables are needed.

### Indexes that matter

- `Post(userId, status, scheduledAt)` — review queue + publish scan.
- `Post(strategyId, status)` — dedupe/repetition context.
- `Channel(userId)`; `Channel(youtubeChannelId)` unique.
- `ContentStrategy(isActive, nextRunAt)` — generation scan.
- `Invitation(tokenHash)` unique, `Invitation(email, acceptedAt)`.
- `PublishingAttempt(postId, attemptNo)` unique, `(idempotencyKey)` unique.
- Partial index: `Post(status) WHERE status IN ('APPROVED','SCHEDULED')` for the publish scanner.

### Ownership enforcement

- Every service method takes `userId` **from the session**, never from input, and every query includes `where: { userId }`.
- `assertOwned<K>(model, userId, id)` helper returns 404 (not 403) on mismatch → no existence oracle.
- Money-grade rule: **no findUnique by id alone** anywhere. Enforced by lint rule/review checklist + tests in Phase 11.

---

## 4. Authentication flow

Auth.js v5 (`next-auth@beta`) + Prisma adapter, **Credentials only**, bcrypt (cost 12).

```
Admin creates invite ──► email with /register?token=<32B base64url>  (DB stores only sha256)
        │
Visitor opens link ──► token hashed, matched to a row:
        │                missing / expired / acceptedAt set / revoked  → generic "invalid" page
        │                email field is fixed to the invite's email (not editable)
        ▼
Submit username + password
        │
        └── $transaction:
              1. UPDATE Invitation SET acceptedAt=now, acceptedByUserId=$u
                 WHERE id=$id AND acceptedAt IS NULL AND revokedAt IS NULL AND expiresAt > now
                 → rowCount must be 1, else abort (prevents duplicate redemption / race)
              2. INSERT User (emailVerified = NULL)
              3. INSERT EmailVerificationToken (hashed, 24h)
        │
        ▼
/app is gated: unverified users only reach /verify-email (+ resend, 3/hour)
        │
Click verify link ──► tx: consume token (single-use conditional update) + set emailVerified
        │
        ▼
Login ──► Auth.js Credentials.authorize: user exists, status=ACTIVE, emailVerified, bcrypt compare
        │   (all failure modes return the same "Invalid credentials" message; timing-safe compare)
        ▼
JWT { sub, role, sv } set, cookie: httpOnly, secure, sameSite=lax, __Secure- prefix in prod
```

**Session strategy: JWT** (required for Credentials), with the mitigation that matters:

- `jwt` callback runs per request → `sv` compared against DB `sessionVersion` only in `requireUser()` (one indexed lookup per mutation/page render, not per asset).
- `requireUser()` → `{ id, role }` or `redirect('/login')`; `requireAdmin()` → role check + 404 for non-admins.
- Suspension: `status=SUSPENDED` or `sv` mismatch → session rejected immediately.

**Password reset:** email enumeration is avoided (always "if that account exists…"), token hashed + single-use, reset bumps `sessionVersion`.

**Rate limits** (Postgres-backed counter table, no Redis):
login 10/15min per IP + per email · register 5/hour per IP · reset 3/hour per email · resend 3/hour per user.

**CSRF:** Server Actions are origin-checked by Next; OAuth state is a sealed, 10-minute, single-use cookie.

---

## 5. YouTube connection flow

```
/app/channels → "Connect channel"
   │  GET /api/youtube/connect
   │     state = base64url(random32) stored in sealed httpOnly cookie (10 min, same-origin path)
   ▼
accounts.google.com/o/oauth2/v2/auth
   scope: youtube.readonly (+ youtube.force-ssl / community scope ONLY if the project's quota
          grant actually includes post creation — see §9 reality check)
   access_type=offline · prompt=consent · include_granted_scopes=true
   ▼
/api/youtube/callback?code&state
   1. verify state == cookie (constant-time) → else 400
   2. exchange code → tokens (server-side only)
   3. GET channels?part=snippet,contentDetails&mine=true → channel id, title, handle, avatar
   4. reject if this youtubeChannelId is already connected to another user (unique constraint)
   5. seal tokens (AES-256-GCM) → upsert Channel (userId, youtubeChannelId)
   6. redirect /channels?connected=<handle>
```

**Token lifecycle.** `getValidAccessToken(channelId, userId)`: if `tokenExpiresAt - 5min > now` return decrypted token; else refresh (single-flight via conditional `UPDATE … WHERE tokenExpiresAt = <old>` to prevent parallel refresh storms); on `invalid_grant` → `status=NEEDS_RECONNECT`, notify user, publishing halts (never silently fails).

**Disconnect** zeroes sealed tokens, sets `status=DISCONNECTED`, and cancels pending scheduled posts (they move to `DRAFT` with an error note rather than silently publishing elsewhere).

---

## 6. Content generation flow

```
Trigger:      manual (Post Generator)  |  Inngest cron (see §8)
                    │
                    ▼
  generationService.run({ userId, strategyId, extraInstructions?, trigger })
   1. load strategy (owner-scoped, isActive) + channel (CONNECTED) + last 10 posts (avoid repetition)
   2. budget check: today's GenerationRun count < user.dailyGenerationLimit → else 429-style error
   3. build prompt  ──────────────────────────────────────────────
        system:  role = YouTube Community post writer for <channel name/handle>
                 + strategy.instructions (verbatim, highest priority)
                 + tone, categories, platform rules (plain text, no markdown headers,
                   no fake links, ≤ 1,000 chars / configurable MAX_POST_CHARS)
                 + hashtag rules: exactly the user's hashtags, max 5, appended at end
                 + mention rules: ONLY these handles may be mentioned: [user-supplied list]
                 + "do not repeat themes/phrasings from these recent posts: …"
        user:    extraInstructions (this run only) — explicitly labelled as additive,
                 "do not override the saved strategy"
   4. Gemini call (@google/genai) — model from GEMINI_MODEL, temperature ~0.9,
      responseMimeType text, AbortSignal timeout 30s, 1 retry on 5xx/429 handled by Inngest
   5. validate (zod + rules):
        non-empty · length ≤ max · no markdown fences/# headings · URL allowlist
        hashtags == user's set (strip invented ones)
        strip every @handle from the body (pasted mentions never link on YouTube);
        the strategy's mention list is stored on the post as tag metadata instead
        reject if ≥ 92% shingle overlap with any of the last 10 posts → 1 regeneration attempt
   6. persist: Post(status=PENDING_REVIEW, mentions=strategy.mentions) + GenerationRun(SUCCEEDED, tokens, latency)
   7. strategy.lastGeneratedAt = now (and nextRunAt = now + frequency when scheduled)
   8. notify: in-app Notification "New post ready for review"
```

**Never** does generation create an `APPROVED` post. Metadata (model, tokens, trigger, latency) lives in `GenerationRun` so usage is auditable.

**Error surfaces:** quota/`429` → "Gemini is rate-limiting us, retrying in a few minutes"; safety block → "Gemini refused this prompt — check your instructions"; auth → admin alert. Errors are stored on the run and shown in the UI, never swallowed.

---

## 7. Review & approval workflow

```
             ┌──────────────── edit content ────────────────┐
             ▼                                              │
 DRAFT ─► PENDING_REVIEW ─► APPROVED ─► SCHEDULED ─► PUBLISHING ─► PUBLISHED
             │  │              │            ▲            │
             │  └─► REJECTED ◄─┘            │            └─► FAILED ─┐
             │                              └──── retry ─────────────┘
             └─► (delete)
```

**Rules, enforced in `reviewService`, not in the UI:**

1. `approve(postId)` → conditional `UPDATE … SET status='APPROVED', approvedAt=now(), approvedByUserId=$u WHERE id AND userId AND status='PENDING_REVIEW'`; 0 rows → conflict error.
2. **Any content edit on an APPROVED/SCHEDULED post resets it to `PENDING_REVIEW`, clears `approvedAt`/`approvedByUserId`, cancels the schedule.** Approval is of *specific content*, not of a post row. (UI warns: "Editing will require re-approval.")
3. `schedule(postId, when)` requires `status=APPROVED` and `when > now`.
4. `reject(postId, reason?)` → `REJECTED`, keeps a note for prompt tuning.
5. Deleting is a hard delete guarded by `status NOT IN (PUBLISHING, PUBLISHED)`; published posts are archived instead.
6. Every transition writes an `AuditLog` row (actor, from, to, at).

---

## 8. Background scheduling (Inngest)

Two crons, two workers, one manual entry point. Nothing more.

| Function | Trigger | Work |
|---|---|---|
| `scan-generation` | cron `*/15 * * * *` | Select `isActive` strategies with `nextRunAt <= now` and channel `CONNECTED` → `step.sendEvent('generation/requested')` per strategy. Sets `nextRunAt` optimistically (`UPDATE … WHERE nextRunAt = <read value>`) so a slow run can't double-fire. |
| `generate-post` | event `generation/requested` | `concurrency: [{ key: 'event.data.userId', limit: 1 }]`, `retries: 3` → calls `generationService.run`. |
| `scan-publish` | cron `*/5 * * * *` | Select posts `status IN ('APPROVED','SCHEDULED') AND scheduledAt <= now` (or `scheduledAt IS NULL AND status='APPROVED'` for immediate publish after approval) → `step.sendEvent('publish/requested')`. |
| `publish-post` | event `publish/requested` | `idempotency: event.data.idempotencyKey`, `concurrency: [{ key: 'event.data.postId', limit: 1 }]`, `retries: 4` → `publishingService.publish(postId)`. |

**Why DB is the source of truth:** every function re-reads the post/strategy inside the run. Inngest is a *trigger and retry engine*, not state storage. If a run is lost, the next scan picks the row up because the row is still `SCHEDULED`.

**Duplicate prevention (three independent layers):**
1. Atomic claim: `UPDATE Post SET status='PUBLISHING', publishClaimId=$uuid, publishClaimExpiresAt=now()+10min WHERE id=$id AND status IN ('APPROVED','SCHEDULED')` — 0 rows ⇒ someone owns it, exit cleanly.
2. `PublishingAttempt.idempotencyKey = sha256(postId + attemptNo)` unique; attemptNo read from the post row inside the claim transaction.
3. `Post.youtubePostId` unique — a second successful API publish would violate the constraint and be rolled back.
4. Stale claims (`publishClaimExpiresAt < now() AND status='PUBLISHING'`) are swept by the scan and requeued only if no `SUCCEEDED` attempt exists.

**Frequency respect:** `nextRunAt` is only advanced *after* a successful generation, and `postsPerRun` is capped at 3. `MANUAL` strategies are never picked up by the cron.

---

## 9. Publishing architecture

### Reality check (important, and it shapes the design)

The public **YouTube Data API v3 does not expose community-post creation** to general projects. Post creation on Community is restricted/partner-only. Therefore:

- The default, always-working path is **manual publishing** (copy → paste → confirm).
- `YouTubeApiPublisher` exists behind the `PublishingPort` interface and is only attempted when `YOUTUBE_COMMUNITY_POSTS_ENABLED=true` **and** the channel's granted scope includes the community-write scope **and** a probe call succeeds. Until then the UI says "API publishing unavailable — manual mode", and we do not pretend otherwise.
- No unofficial endpoints, no browser automation.

```ts
interface PublishingPort {
  method: 'API' | 'MANUAL';
  isAvailable(channel): Promise<boolean>;
  publish(post): Promise<{ ok: true; youtubePostId: string } | { ok: false; kind: 'RETRYABLE'|'PERMANENT'; code: string }>;
}
```

### `publishingService.publish(postId)` — the gate sequence

```
0. load post (owner-agnostic here: job context) with channel
1. verifyApproval: status ∈ {APPROVED, SCHEDULED} AND approvedAt NOT NULL AND
   content unchanged since approval (compare sha256(content) to approvedContentHash)
   → else FAILED(PERMANENT, 'NOT_APPROVED')
2. verifyChannel: status = CONNECTED (else PERMANENT 'CHANNEL_DISCONNECTED')
3. verifyToken: getValidAccessToken → refresh or NEEDS_RECONNECT (RETRYABLE once, then PERMANENT)
4. verifyEligibility: scheduledAt <= now, schedule not cancelled
5. verifyContent: re-run the same validator used at generation (length, mentions allowlist)
6. claim (§8) → create PublishingAttempt(STARTED)
7. dispatch to PublishingPort
8. success  → status=PUBLISHED, publishedAt, youtubePostId (or publishingMethod=MANUAL),
              attempt=SUCCEEDED, Notification, AuditLog
   failure  → attempt=FAILED; RETRYABLE → status=SCHEDULED, errorMessage, nextAttemptAt (backoff
              5m → 15m → 1h → 6h, max 4) ; PERMANENT → status=FAILED
   exhausted → status=FAILED + Notification "needs your attention"
```

**Manual fallback flow:** `/review/[id]` shows the approved content in a copy-optimized panel with the channel name/handle, "Copy post" (clipboard + toast), the post's tag checklist (copy a bare handle, type `@` in YouTube, paste, pick the channel), and **"I've published it on YouTube"** — a two-step confirm (dialog states the exact channel and that we cannot verify it) which sets `PUBLISHED`, `publishingMethod=MANUAL`, `publishedAt=now`, and `PublishingAttempt(method=MANUAL, status=SUCCEEDED)`. Nothing is marked published without that click.

---

## 10. Environment variables

```bash
# App
APP_URL=http://localhost:3000            # https://… in prod (used for links, OAuth redirect)
NODE_ENV=development

# Database (Neon)
DATABASE_URL=postgresql://…-pooler.…/karis?sslmode=require     # runtime (pgbouncer)
DIRECT_URL=postgresql://…/karis?sslmode=require                # migrations only

# Auth
AUTH_SECRET=                                # openssl rand -base64 32
AUTH_URL=http://localhost:3000
AUTH_TRUST_HOST=true                        # Vercel
TOKEN_ENCRYPTION_KEY=                       # openssl rand -base64 32 — 32 bytes, AES-256-GCM

# Email (Resend)
RESEND_API_KEY=
EMAIL_FROM="Karis <noreply@yourdomain.com>"

# Gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
MAX_POST_CHARS=1000
GEMINI_TIMEOUT_MS=30000

# YouTube OAuth
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:3000/api/youtube/callback
YOUTUBE_COMMUNITY_POSTS_ENABLED=false

# Inngest
INNGEST_EVENT_KEY=
INNGEST_SIGNING_KEY=
INNGEST_DEV=1                                # local only

# Ops
LOG_LEVEL=info
ADMIN_EMAILS=you@example.com                 # bootstrap: first admin promotion
```

All access goes through `src/lib/config.ts` (zod-parsed, throws at boot). Nothing under `NEXT_PUBLIC_` except `APP_URL` if a link needs it client-side.

---

## 11. External service setup (manual steps)

1. **Neon** — create project `karis`, branch `main`; copy pooled + direct URLs. Enable branch for previews (optional).
2. **Auth.js** — `AUTH_SECRET` (`openssl rand -base64 32`). No third-party dashboard needed.
3. **Resend** — add domain, verify DNS (SPF/DKIM), create API key. Until verified, use `onboarding@resend.dev` for testing only.
4. **Gemini** — Google AI Studio → API key; confirm the model id in `GEMINI_MODEL` exists for your key (model names move; the app reads it from env for that reason).
5. **Google Cloud / YouTube OAuth** — new project → enable *YouTube Data API v3* → OAuth consent screen (External, Testing, add your account as test user) → Credentials → OAuth client (Web) with redirect `…/api/youtube/callback`. Scopes: `youtube.readonly` (+ `youtube.force-ssl` only if post write access is actually granted to you). Request quota extension / Community-post access separately — until approved, leave `YOUTUBE_COMMUNITY_POSTS_ENABLED=false`.
6. **Inngest** — create app `karis`, copy event + signing keys, set the sync URL to `https://<app>/api/inngest`. Locally run `yarn inngest:dev`.
7. **Vercel** — import repo, add all env vars to Production + Preview, set `APP_URL`/`AUTH_URL` to the deployment URL.

---

## 12. Deployment plan

**Environments:** local → Vercel Preview (Neon branch) → Vercel Production (Neon `main`).

- **Build:** `prisma generate && next build`. Migrations are **not** run at build time (build machines are ephemeral and race). Run `prisma migrate deploy` from CI or manually before promoting.
- **Runtime:** Node 22/24. Prisma uses `DATABASE_URL` (pooled). `DIRECT_URL` is only referenced by the datasource block for migrations.
- **Health:** `GET /api/health` → db `SELECT 1` + config validity (no secrets echoed).
- **Observability:** structured JSON logs (`requestId`, `userId`, `postId`, `jobRunId`); `AuditLog` for state changes; Inngest dashboard for job history; Vercel logs for HTTP. Alert on: publish failures ≥ 3 in 15 min, OAuth `NEEDS_RECONNECT`, Gemini error rate.
- **Backups:** Neon PITR (7 days on launch plan) + weekly `pg_dump` to object storage. Document restore drill in Phase 12.
- **Rollback:** Vercel instant rollback for code; migrations are forward-only and written additively (no destructive column drops in the same release).
- **Sea of small risks:** cold starts on publish scans are fine (5-min cadence), but `maxDuration` must be ≥ 60s for generation functions on Vercel; set it explicitly.

---

## 13. Open questions for review

1. **Auth library:** Auth.js + credentials (proposed — no vendor lock-in, full control of invite flow) vs Clerk (faster, but invitation/verification flows move into Clerk's model and cost per MAU). **Recommendation: Auth.js.**
2. **Email verification on top of invitation** — double friction. Proposal: keep it (prompt requires it explicitly), but auto-verify when the invite token was delivered to that exact address *if you prefer*. Default: explicit verification.
3. **YouTube community publishing** — accepted as manual-first. Confirm you're OK with the UI advertising "manual mode" until access is granted.
4. **Post-length limit** — 1,000 chars default (configurable). YouTube Community allows more, but short posts perform better; say if you want ~3,000.
5. **Time zones** — per-user timezone stored; cron runs in UTC and strategies are evaluated in the user's TZ for "daily at 9am"-style expectations (implemented as `nextRunAt` computed in user TZ).
6. **Rate limiting** — Postgres counters (no Redis). Fine at this scale; flag if you expect thousands of users.
