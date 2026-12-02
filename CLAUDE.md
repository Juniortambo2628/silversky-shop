# Silver Sky Events shop (shop.silverskyevents.com)

The online ordering platform for Silver Sky Events: customers browse four
service lines (furniture and décor, catering, sanitation, AV and production),
build a quote request, and the Silver Sky team takes it from quote to invoice to
delivery in the admin at `/admin`. Products, prices, images, promotions and
recommendation questions are edited by staff in the admin; page layouts, the
checkout and the quote format live in code.

Two sides work on it: **Kevin** (developer, owns the repository) and the
**Silver Sky / OmniSpace team** (non-technical), who work through Claude Code
signed in to GitHub as the `Omnispace3D` account. Both use Claude Code here, so
this file is the shared rulebook. When a request and this file disagree, follow
this file and say so.

## Merging is deploying

Every merge to `main` runs the tests and deploys to shop.silverskyevents.com
automatically (`.github/workflows/deploy.yml`). There is no staging. So:

- Never push to `main`. Work on a branch and open a pull request.
- Use the branch your Claude Code session assigns (usually `claude/...`); if it
  assigns none, name it after the change (`silversky/<short-topic>`).
- One request per pull request. Small pull requests are reviewed faster and are
  easy to undo.
- Never merge a pull request from the Silver Sky side. Kevin reviews and merges
  (see `.claude/skills/steward/SKILL.md`).

## Before you start

1. `git fetch origin && git checkout -b <branch> origin/main`: always start from
   the latest `main`.
2. Check open pull requests that touch the same pages. If one does, stop and say
   so, so the two changes can be coordinated.
3. Restate the request in plain language: what will change, what stays the same,
   which pages are affected. Ask when something is unclear.
4. If the change is to something staff can edit in `/admin` (products, prices,
   images, stock, promotions and banners, add-on tips, recommendation questions,
   chatbot answers, settings), say so: it is quicker there and needs no pull
   request.

## Working with the team: changes, feedback and files

The team is not technical. Keep every reply in plain words: say what will change
and that it has been "sent to Kevin for approval". Don't talk about branches,
commits or pull requests unless they ask. Every request ends in one of three
places:

1. **A change you can make** (wording, layout, styling): make it and open a pull
   request as described below. Kevin approves it and it goes live.
2. **Feedback, a problem or an idea** they don't want built yet, or anything in a
   high-risk area: open a GitHub issue in this repository instead of changing
   code. Title it `[Team] <short plain summary>`. In the body, put their own
   words, the page or link, what they expected and what they saw, and any
   figures with their source. Then tell them it has been passed to Kevin. When
   unsure whether they want a change or a note, ask.
3. **Files they share** (photos, logos, documents):
   - The repository is public. **Never commit documents** such as company
     profiles, letters, price lists, contracts or anything marked confidential.
     Read them in the conversation, use the facts (with the document and page
     as the source), and leave the file out.
   - Photos and logos meant for the site go on a branch under
     `content-inbox/<YYYY-MM-DD>-<short-topic>/`, with a `NOTES.md` listing each
     file and which product or page it belongs to. Open a pull request titled
     `[Content] <topic>`. Kevin loads them through `/admin`; they never go live
     straight from the inbox.
   - If the change is something staff can do themselves in `/admin`
     (products, prices, images, stock, promotions, add-on tips, recommendation questions, settings), say so as well: it is quicker and needs no approval.

## Content rules

- **No invented prices or facts.** Prices come from Silver Sky's rate card or
  from the team in the conversation. If a price is unknown, the item stays
  "Request a quote" (`is_poa`); never guess one. The same goes for capacities,
  sizes and product details.
- **Product codes** use the `SSE-` prefix. Don't renumber existing codes; orders
  refer to them.
- **Quote first.** Customers request a quote; no payment details appear before
  the team approves an order. Don't add up-front payment without Kevin.
- **Voice:** plain and friendly, short labels, British spelling, Kenya Shillings
  written as `KSh`.

## Before you open a pull request

Run these and fix what fails (CI runs the tests and blocks the merge):

```bash
composer install && npm ci          # first time only
cp -n .env.example .env && php artisan key:generate   # first time only
vendor/bin/phpunit                  # all tests must pass
npm run build                       # must build
```

- Look at the change in a browser on desktop and at phone width (390px), and put
  screenshots in the pull request.
- Fill in the pull request template, including the risk level.

## High-risk areas: mark the pull request "Needs Kevin"

Changes here are allowed, but say so before building, and Kevin approves them
before merge (`.github/CODEOWNERS` makes this automatic):

- Orders and money: checkout (`CheckoutController`, `OrderService`), prices and
  totals, VAT, the discount engine (`PromotionService`), M-Pesa and bank
  payment references, the quote/invoice PDF (`core/Invoice.php`).
- Login and permissions: `app/Http/Controllers/Auth`, admin roles, middleware,
  who can see which orders.
- Email: `core/Mailer.php`, order and contact notifications.
- The database: anything in `database/`. Never edit an old migration; add a new
  one.
- The catalogue seed `data/catalog.json` (codes and prices that orders rely on).
- Configuration and deployment: `config/`, `bootstrap/`, `routes/`, `.github/`,
  `.env*.example`, `composer.json` / `package.json` (new packages), `public/index.php`,
  `config.php`, and this file.
- Never put secrets in code, pull requests or messages: no passwords, keys,
  server paths or values from `.env`. The repository is public.

Wording, layout and styling of the storefront and account pages
(`resources/js`, `resources/css`) are low risk.

## How the shop is built (reuse, don't reinvent)

Laravel + Inertia + React, Tailwind CSS, Vite. Some older PHP pieces remain in
`core/` (quote PDF, email) and `config.php`; leave them unless the change is
about them.

- Pages: `resources/js/Pages` (Catalog, Cart, Checkout, Plan, Account, Admin).
  Layouts in `resources/js/Layouts` (`StorefrontLayout` for the public shop,
  `AdminLayout` for `/admin`). A page attaches its layout as a persistent
  layout (`Page.layout = ...`), like its neighbours; don't wrap the page's
  content in a layout yourself.
- Shared pieces in `resources/js/Components`: `ProductCard`, `TwoPanel`,
  `Modal`, `FormField`, `PrimaryButton` / `SecondaryButton`, `StatusBadge`,
  `Table`, `Icon`, `AddonTip`, `PromoBanners`. Use them before writing new ones.
- Colours come from the theme in `tailwind.config.js` (`brand-blue`,
  `brand-blue-dark`, `brand-blue-pale`, `brand-silver`, `brand-body-text`, ...).
  Write `bg-brand-blue`, never `bg-[#17ACE3]`.
- Every page must work at 390px wide without sideways scrolling.
