# Karis — Design System

**Direction:** dark editorial × creative control room × futuristic productivity.
Reference: the Payload-style admin shot — one flat near-black canvas, hairline dividers instead of card borders, a dense left rail, monospaced metadata, a large sans page title, and a right-hand live preview pane.

**The rule that keeps it from looking like a template:** structure comes from *lines, space and type scale* — never from rounded cards, gradients, glows, or icon confetti.

---

## 1. Color

### Foundation (surfaces step up by ~4–6 lightness points, nothing else)

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#08090A` | App canvas behind everything |
| `ink-900` | `#0B0C0D` | Sidebar, topbar, editor rail |
| `ink-850` | `#111214` | Panel / preview background |
| `ink-800` | `#16181A` | Inputs, wells, code blocks |
| `ink-750` | `#1D1F22` | Hover state on surface |
| `line` | `#26282B` | Hairline dividers (1px, the main structural device) |
| `line-strong` | `#3A3D41` | Focus ring base, active dividers |

### Text

| Token | Hex | Use |
|---|---|---|
| `bone` | `#F2F1EC` | Primary text (warm white, never pure #fff) |
| `ash-400` | `#9B9B95` | Secondary text, labels, metadata |
| `ash-500` | `#72726C` | Tertiary / placeholder / disabled |
| `ash-600` | `#55554F` | Faintest — timestamps in tables |

### Accents

| Token | Hex | Use |
|---|---|---|
| `lime-400` | `#D6FB4F` | Primary action, active nav, focus, "live" |
| `lime-500` | `#C2F030` | Pressed / hover-darkened lime |
| `lime-950` | `#1B2410` | Lime tint fill (selected row, badge bg) |
| `amber-400` | `#E3B163` | Pending review, scheduled, needs attention |
| `clay-400` | `#E2745F` | Failed, rejected, destructive |
| `mint-400` | `#8AD6BE` | Published, verified |
| `violet-400` | `#A99CF5` | Published-via-API only (never decorative) |

**Discipline:** lime is reserved for *the one action that matters on the screen*. If two things are lime, one of them is wrong. Status colors never appear as backgrounds at full saturation — only as text + 12% tinted fill + a 1px dot.

Contrast: `bone` on `ink-950` = 17.8:1; `ash-400` on `ink-900` = 6.4:1; lime on ink = 14:1; **ink** on lime = 13:1 (buttons use dark text on lime, never white).

---

## 2. Typography

| Role | Family | Notes |
|---|---|---|
| Display | **Bricolage Grotesque** (variable, `opsz 12–96`, `wght 400–800`) | Page titles, hero, empty-state headlines. `letter-spacing: -0.03em`. |
| UI | **Inter Tight** | Everything interactive. 13–14px body, `-0.01em`. |
| Mono | **JetBrains Mono** | IDs, timestamps, status codes, counts, keyboard hints, `0.02em` tracking, uppercase at 10–11px. |
| Editorial accent | **Instrument Serif italic** | Only in auth marketing panel + empty states. Contrast, not decoration. |

### Scale (px / line-height / weight / tracking)

| Token | Size | LH | Weight | Where |
|---|---|---|---|---|
| `display-xl` | 64 | 0.95 | 700 | Marketing hero |
| `display-lg` | 44 | 1.0 | 700 | Auth panel, 404 |
| `title` | 30 | 1.15 | 600 | Page title (single h1 per page) |
| `title-sm` | 22 | 1.25 | 600 | Section headers, dialog titles |
| `subtitle` | 16 | 1.5 | 500 | Card headings, lede |
| `body` | 14 | 1.55 | 400 | Default |
| `body-sm` | 13 | 1.5 | 400 | Dense tables, forms |
| `label` | 11 | 1.2 | 500 | Uppercase mono labels — `LS 0.08em` |
| `micro` | 10 | 1.2 | 500 | Timestamps, counts, badges |

Line length capped at `68ch` for prose, `52ch` for post previews.

---

## 3. Space & grid

- Scale: `2 4 8 12 16 20 24 32 40 56 72 96` (2px base unit, no arbitrary values in components).
- Page gutter: 32px desktop / 20px tablet / 16px mobile. Section rhythm: 40px between blocks.
- Sidebar: **260px** fixed, 1px right border, collapsible to 64px rail below `lg`.
- Editor split (review screen): 58% content / 42% preview, divider is a 1px line, each pane scrolls independently — the reference layout.
- Max content width: 1180px, except the review split which goes full-bleed.
- Dense table rows: 44px. Form field vertical rhythm: 20px.

---

## 4. Radius, borders, elevation

- Radius: `2px` inputs/buttons/badges, `4px` dialogs/popovers, `999px` only for the live-status dot. **No 12px+ rounding anywhere.**
- Borders: 1px `line`. Cards are *not* bordered boxes — they are regions separated by hairlines (top border on sections, left border between panes).
- Elevation: **no drop shadows** on surfaces. Only two exceptions: dialog (`0 24px 64px -12px rgba(0,0,0,.8)` + 1px `line-strong`) and dropdown (same, tighter).
- Focus: 1px `lime-400` ring + 2px offset in `ink-950`. Never `outline: none` without a replacement.

---

## 5. Components

### Button
| Variant | Look |
|---|---|
| `primary` | Lime bg, `ink-950` text, 2px radius, 32–36px tall, weight 500. One per view. |
| `secondary` | Transparent, 1px `line-strong`, `bone` text, hover → `ink-750`. |
| `ghost` | No border, `ash-400` → `bone` on hover, `ink-800` bg on hover. |
| `danger` | Transparent, `clay-400` text; confirm dialogs use solid clay. |
| `link` | Underline offset 3px on hover only. |

Sizes: `sm` 28px / `md` 34px / `lg` 40px. Icon-only buttons are 32px square, `aria-label` mandatory. Loading = label swaps to a 12px mono "WORKING" + 1px lime progress line, and the button does not resize.

### Input / Select / Textarea
`ink-800` bg, 1px `line`, `body-sm`, 34px tall, 2px radius, placeholder `ash-500`. Focus → border `lime-400`. Error → border `clay-400` + `micro` clay message below. Never labels inside inputs; labels sit above in `ash-400` 12px. Helper text is mono 10px.

### Status badge
`micro` mono uppercase, 1px border at 25% color, 12% color-tinted fill, 5px dot. Eight post statuses map to: DRAFT ash · PENDING_REVIEW amber · APPROVED lime · SCHEDULED amber-outline · PUBLISHING lime-pulse · PUBLISHED mint · REJECTED ash strikethrough-free · FAILED clay.

### Empty state
Left-aligned, not centered-in-a-box: `label` eyebrow (mono, ash), `title-sm` statement, one sentence of substance, one primary action. A 1px horizontal rule above, nothing else. No illustration blobs.

### Loading
Skeletons are `ink-800` blocks at correct dimensions with a 1.6s opacity pulse (never a shimmer sweep). Route transitions: 120ms fade + 4px rise on the main column only; sidebar stays fixed.

### Error state
Inline block with 1px `clay` left border, `ink-850` bg, title in `bone`, detail in `ash-400`, one recovery action. Toasts: bottom-right, 360px, `ink-850`, 1px line, 3s, no icons except a 4px status dot.

### Navigation (shell)
- Sidebar: logo mark (24px square, lime hairline) + wordmark; nav groups labelled in `micro` mono uppercase `ash-600`; active item = `bone` text + 2px lime bar on the left edge + `ink-850` bg; hover = `ink-900`.
- Topbar: 56px, breadcrumb as `ash-400` links + current page in `bone`, right side = channel switcher, notifications dot, avatar menu. Bottom 1px line.
- Page header: title 30px + contextual actions right-aligned + status metadata strip below in mono (status · last saved · modified · created) — directly modeled on the reference.

### Motion (Framer Motion, `useReducedMotion` respected everywhere)
| Interaction | Spec |
|---|---|
| Page enter | opacity 0→1, y +6→0, 180ms `cubic-bezier(.16,1,.3,1)` |
| Dialog | scale .985→1 + fade, 160ms; backdrop blur 4px, fade 120ms |
| Sidebar item | layout `x` indicator 160ms |
| Status change | badge dot pulse 2×, 900ms, then rest |
| Post approve | row slides out 220ms + `+1 approved` mono toast |
| Publish progress | 1px lime line growing left→right, indeterminate 1.4s |
| Hover | 90ms color/border only; **no transforms on rows or cards** |

---

## 6. Accessibility & responsive

- Every interactive element: visible focus, 44px min touch target on `< md`.
- Status is never color-only — always dot + uppercase word.
- Motion ≤ 200ms for state, ≤ 300ms for layout; all disabled under `prefers-reduced-motion`.
- Breakpoints: `sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536`. Sidebar → bottom tab bar (5 items + "More") below `md`; review split becomes stacked tabs (Content / Preview).
- Font rendering: `-webkit-font-smoothing: antialiased`, `text-rendering: optimizeLegibility`.

---

## 7. Copy voice

Imperative, specific, quiet. "Connect a channel", "Approve & schedule", "3 posts need review". Never "Oops!", never "Let's get started!", no exclamation marks. Numbers always from the database, formatted `3` not `03`. Empty states state the *next action*, not the absence.
