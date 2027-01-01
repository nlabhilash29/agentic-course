# From Zero to Agent — standalone site

_Deployed via Vercel's Git integration — every push to `main` auto-deploys to the same production URL._

A static landing page (`index.html`) + the game itself (`game.html`), gated behind
annual Gumroad Membership subscriptions, verified by a tiny serverless function
(`api/verify-license.js`). No database, no accounts system beyond that one
function + Gumroad's own license-key API.

## What's here

- `index.html` — the pricing/landing page
- `game.html` — the actual game (31 levels, 10 project blocks), locked behind a
  license-key paywall until a visitor enters a valid Gumroad license key —
  except for a **free trial**: Arc 1's first two levels are playable by
  anyone with no key, and the second of those two includes one free AI
  Tutor Mode session
- `api/verify-license.js` — a Vercel serverless function that checks a license
  key against all three Gumroad products (Quiz Only, Full Course, AI Tutor
  Mode) and tells the browser which course tier (if any) and whether Tutor
  Mode is licensed, also checking whether the membership has lapsed
- `api/tutor-chat.js` — a Vercel serverless function that runs the actual AI
  Tutor Mode conversation (calls the Claude API, scoped to whichever single
  level the learner is on)
- `api/project-review.js` — a Vercel serverless function that reviews one
  answer to one TicketPilot project task and gives short, specific feedback
  (same Claude API key as Tutor Mode)
- `package.json` — minimal, just needed so Vercel treats the API function as
  an ES module

## Step 1 — Gumroad products (already created)

Three products are live in your Gumroad account as **annual Memberships**
(still **unpublished** until you connect a payout method — Settings →
Payments — since that needs your own bank/tax details):

- **From Zero to Agent — Quiz Only** — $50/year
  - Purchase URL: `https://abhinl.gumroad.com/l/rgipzc`
  - Product ID (for Vercel env vars, never put this in public HTML):
    `2gZdMZut1yaPGQG3ahRnmA==`
- **From Zero to Agent — Full Course** — $100/year
  - Purchase URL: `https://abhinl.gumroad.com/l/aixlku`
  - Product ID: `hCgOdLejXYMR_-1WRZP-fw==`
- **From Zero to Agent — AI Tutor Mode** (add-on, Full Course only — Tutor Mode lives on project tasks, which Quiz Only doesn't include) — $50/year
  - Purchase URL: `https://abhinl.gumroad.com/l/dlsdum`
  - Product ID: `KCRAvz31DZlMyp47bbGeCQ==`
  - Fully wired in: `verify-license.js` checks this product and reports
    `tutor: true/false` back to the game, and `api/tutor-chat.js` runs the
    actual Socratic tutoring conversation via the Claude API.
- The two older one-time products (`xubgmz` Quiz Only, `qettma` Full Course)
  are superseded by the annual ones above. They were never published (payout
  method was never connected) and have 0 sales, so there's nothing to migrate
  — just leave them unpublished/retired.

All three have **"Generate a unique license key per sale"** enabled (via the
License key content block) and **"Members will lose access when their
memberships end"** turned on. **Purchasing Power Parity is turned OFF**
account-wide — pricing is flat everywhere, no location-based discount.

**Still to do yourself:** connect a payout method (Settings → Payments) so you
can publish both products — this needs your bank account/tax details, which
is why it's left to you. If you're based in India: open **Settings →
Payments**, and in the "Where are you located?" step, change the country
from the United States default to **India** before continuing — PayPal
payouts aren't available for India, so leaving the country on United States
can hide the correct bank-deposit option. Once India is selected, fill in
your bank account details there and save; Gumroad will then let you publish
both products, and first-time buyers anywhere in the world will be able to
check out for real instead of only seeing "Add to wishlist."

## Step 2 — Purchase links (already wired in)

`index.html` and `game.html` already point at the real purchase URLs above —
no placeholders left to swap in.

## Step 3 — Deploy to Vercel

1. Push this folder to a GitHub repo (or use the Vercel CLI directly with
   `vercel` from inside this folder — either works).
2. Import the repo into Vercel (vercel.com → New Project). No build command
   needed — it's a static site with one API route; Vercel auto-detects
   `api/verify-license.js` as a serverless function.
3. In the Vercel project's **Settings → Environment Variables**, set (or update,
   if migrating from the old one-time products):
   - `GUMROAD_PRODUCT_ID_QUIZ` = `2gZdMZut1yaPGQG3ahRnmA==`
   - `GUMROAD_PRODUCT_ID_FULL` = `hCgOdLejXYMR_-1WRZP-fw==`
   - `GUMROAD_PRODUCT_ID_TUTOR` = `KCRAvz31DZlMyp47bbGeCQ==`
   - `ANTHROPIC_API_KEY` = an Anthropic API key with billing enabled
     (console.anthropic.com → Settings → API Keys). **This one needs to be
     added by you directly in the Vercel dashboard** — API keys should never
     be typed into chat or entered by an agent on your behalf. Without this
     var set, Tutor Mode will show "not configured yet" instead of chatting.
     Each tutoring exchange calls the Claude API (model: `claude-haiku-5-5`,
     chosen for low per-exchange cost) and has a small per-request cost —
     this is the usage the Tutor Mode price is meant to cover. A session
     auto-wraps after ~12 exchanges so a single session can't run away in
     cost.
4. Redeploy (Vercel does this automatically after you add env vars, or
   trigger a redeploy manually).
5. Visit your Vercel URL — `index.html` is the pricing page, `/game.html` is
   the gated game.

## How the gating actually works

- A visitor lands on `game.html` with no stored license → sees a paywall
  screen with both tiers' buy buttons and a license-key input.
- They buy on Gumroad → Gumroad emails them a license key automatically
  (because you turned on "generate a unique license key" in Step 1).
- They paste that key into the game → it POSTs to `/api/verify-license` →
  the serverless function calls Gumroad's license verification API server-side
  (checking the Full Course product first, then Quiz Only) → tells the
  browser which tier, if any, is valid.
- The browser stores the result in `localStorage` so they don't need to
  re-enter the key on their next visit (same browser/device only — that's a
  known limitation of this simple, no-database approach; if someone switches
  devices they re-enter their key once).
- **Quiz Only** buyers see and can complete all 31 levels; every project
  block shows a locked "Upgrade to Full Course" card instead of the real
  task.
- **Full Course** buyers get everything, exactly as the game worked before
  this paywall was added.

## Free trial (no key needed)

- The paywall screen on `game.html` has a **"Try 2 levels free"** button.
  It drops a visitor straight into Arc 1's first two levels
  (`FREE_TRIAL_IDXS` in `game.html`) with no license key at all.
- The **second** of those two levels also shows a clearly-labeled
  **"✨ Free Tutor Mode preview — available on this level only"** badge, with
  a button that opens one real AI Tutor Mode session (same `api/tutor-chat.js`
  backend that paying Tutor Mode customers use). The first level has no
  tutor badge, just a small hint that it unlocks on the next level.
- The preview is a one-time, client-side flag
  (`courseGameTutorPreviewUsed` in `localStorage`) set the moment the
  learner sends their first message in that session — not when they merely
  open the panel. Once set, the badge/button disappear on repeat visits.
  This is soft (clearing localStorage resets it), same trust model as the
  rest of the license gating.
- Finishing the second free level shows **"Unlock all 31 levels →"** instead
  of a "Next level" button, which leads to a small trial hub (the two free
  levels + the full pricing block) rather than back into levels 3+.
- To change which levels are free, or how many, edit `FREE_TRIAL_START_IDX` /
  `FREE_TRIAL_IDXS` / `TUTOR_PREVIEW_IDX` near the top of the license-gating
  section in `game.html`.

## Hand-holding on the TicketPilot project blocks

Each of the 12 project blocks (30 individual tasks total) now has two layers
of support beyond the original narrative + prompt, so a learner isn't just
handed instructions and left to figure it out alone:

- **A per-task explainer** (`explain` field on each task / block in
  `PROJECT_BLOCKS` in `game.html`) — 2-3 sentences on what that *specific*
  task is testing and why, shown directly above its instructions. This is
  separate from the block's shared narrative, which still sets the overall
  scene.
- **"Get feedback →"** on every task — calls `api/project-review.js`, which
  sends the learner's current answer (plus that task's own context) to the
  Claude API and returns a short, specific review: what's working, and one
  concrete thing that's missing or could be sharper. It never rewrites the
  answer for them. Feedback is stored per-task in `localStorage`
  (`courseGameProjectFeedback`) so it persists across visits, same as the
  answers themselves. Clicking "Get feedback" also saves the answer, so it
  doubles as a save action.

### Project-task concept coverage

Every one of the 31 quiz levels' concepts is now exercised in a project task
somewhere. The 5 TicketPilot blocks (Arcs 1–5) carry everything that
plausibly fits a product team post-training/serving an existing hosted
model — including, as of this pass, memory design, the single-vs-multi-agent
call, loop debugging, SFT trace selection, distillation, RL environments,
quantization/KV-cache, speculative decoding, parallelism, cost-vs-value, and
production context engineering. The 7 standalone Arc 6 blocks hold concepts
that would be a genuine force-fit for TicketPilot specifically — anything
that only makes sense for a team pretraining a model from scratch or
releasing weights publicly (tokenizer choice, data curation, architecture
shape incl. MoE, architecture/optimizer pairing, custom kernels, scaling the
training harness, open-weight guardrails) — so the throughline stays intact
rather than bending TicketPilot's own story to cover them.

### Self-contained question rule

Every free-text task's `explain` field must give the learner everything
needed to attempt an answer — either a fact already taught in that arc's
quiz theory, or a concrete, named menu of options restated right there —
never something that assumes unstated knowledge of "the system" (an
API surface, an architecture, a technique) the learner was never shown.
`contextSpec`-style tasks that ask the learner to *design* something from
taught concepts are exempt (there's no external menu to restate); tasks
that ask the learner to *choose among options* always restate the options.
Audited 2026-12-31: all 23 TicketPilot-block tasks already named their
concrete facts/options inline (block narratives + per-task `explain`); 6
of the 7 Arc 6 standalone tasks needed the menu made explicit —
`tokenizerChoice`, `dataCuration`, `customKernels`, `archOptimizer`,
`trainingHarness`, and `openWeightGuardrails` were rewritten to name their
concrete levers/options in `explain` (`architectureShape` already named
its two options and needed no change).

### AI Tutor Mode UX (project tasks only)

Tutor Mode lives only on the 30 TicketPilot project tasks (23 across
Blocks 1-5 + 7 standalone Arc 6 tasks) — **not** on the 31 quiz
questions. That was a deliberate call, not an oversight: the quiz is
3-choice MCQ with an immediate reveal (right answer + explanation shown
the instant you pick), so there's a very short window where a tutor
could help and almost no cost to being wrong. The 30 project tasks are
open-ended free text with no elimination shortcut, and the only other
help available ("Get feedback") only shows up *after* you've already
submitted — so a tutor to think out loud with *before* writing has real,
distinct value there that it doesn't have on the quiz.

Each project task has its own "🎓 Ask tutor" pill that opens an inline
chat scoped to that one task (fresh session each time; it gets the
task's own explain/prompt text). The pill only renders when
`tutorLicensed` is true — project blocks already require the Full
Course tier, so this never shows for Quiz Only — and "Get feedback"
(the actual AI evaluation on every task) works identically with or
without the Tutor add-on. Quiz questions always reveal the correct
choice + explanation on selection regardless of license, independent of
all of this.

**Free-trial preview:** since free trial never reaches a real project
block (those need Full Course + finishing a whole arc), the trial hub
has a dedicated one-off preview screen (`renderTrialProjectPreview`)
built on one real task (Block 1's "the one job it must never get wrong")
so prospective buyers can sample a genuine Tutor Mode session before
paying. It's a one-time session gated by the same `tutorPreviewUsed`
flag the old quiz-level preview used; once spent, the pill disappears
and a note points at the $50/yr add-on.

### Testing note

`game.html` currently has a `TEMP_TEST_FULL_ACCESS = true` flag near
`// ---- License gating ----` that forces full-course + tutor access for
everyone, so the project blocks can be checked without a real license key.
**Set it back to `false` before pricing/Gumroad is reconnected** — otherwise
the paywall won't gate anything.

## Known limitations (fine for a V1, worth knowing)

- No account system — license verification is per-browser via localStorage,
  not tied to an email/login. Someone can share their license key with a
  friend; this is the same trust model most small Gumroad-gated tools use.
- If you ever want to raise the license-key friction (e.g. one key only
  works once), Gumroad's API supports an `increment_uses_count` /
  max-uses-per-key setting — the current function passes
  `increment_uses_count: 'false'` so the same key can be used to unlock the
  game on multiple devices without "using up" a limited redemption count.
  Flip that if you'd rather cap it.
- Playtester accounts: since there's no backend database, the easiest way to
  give your 2–3 outside playtesters free access is to just generate test
  license keys for each Gumroad product (Gumroad lets you issue keys without
  a real payment in test mode / "ping" test purchases) and hand those to
  them directly, or temporarily drop the paywall by hardcoding
  `licenseTier = 'full';` right after it's declared in `game.html` while they
  test, then removing that line again before going live.
