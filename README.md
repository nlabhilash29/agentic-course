# From Zero to Agent — standalone site

_Site is branded "From Zero to Agent." The Gumroad product titles below still
say "AI Systems & Agents: The Game" since those weren't renamed — do that in
Gumroad → your product → Settings if you want them to match._

_Deployed via Vercel's Git integration — every push to `main` auto-deploys to the same production URL._

A static landing page (`index.html`) + the game itself (`game.html`), gated behind
a one-time Gumroad purchase, verified by a tiny serverless function
(`api/verify-license.js`). No database, no subscriptions, no backend beyond
that one function.

## What's here

- `index.html` — the pricing/landing page
- `game.html` — the actual game (31 levels, 10 project blocks), locked behind a
  license-key paywall until a visitor enters a valid Gumroad license key
- `api/verify-license.js` — a Vercel serverless function that checks a license
  key against both Gumroad products and tells the browser which tier it is
- `package.json` — minimal, just needed so Vercel treats the API function as
  an ES module

## Step 1 — Gumroad products (already created)

Both products are live in your Gumroad account (still **unpublished** until
you connect a payout method — Settings → Payments — since that needs your own
bank/tax details):

- **AI Systems & Agents: The Game — Quiz Only** — $50
  - Purchase URL: `https://abhinl.gumroad.com/l/xubgmz`
  - Product ID (for Vercel env vars, never put this in public HTML):
    `Ua1HjopWwI5Zx9zGIKTNPw==`
- **AI Systems & Agents: The Game — Full Course** — $100
  - Purchase URL: `https://abhinl.gumroad.com/l/qettma`
  - Product ID: `b2EFskl23PSMfQE8SmNbGQ==`

Both have **"Generate a unique license key per sale"** enabled (via the
License key content block). **Purchasing Power Parity is turned OFF**
account-wide — pricing is a flat $50 / $100 everywhere, no location-based
discount.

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
3. In the Vercel project's **Settings → Environment Variables**, add:
   - `GUMROAD_PRODUCT_ID_QUIZ` = `Ua1HjopWwI5Zx9zGIKTNPw==`
   - `GUMROAD_PRODUCT_ID_FULL` = `b2EFskl23PSMfQE8SmNbGQ==`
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
