## What changed
<!-- In plain language: what will customers or the team see differently? Which pages? -->

## Why
<!-- The request this answers. -->

## Screenshots
<!-- Before and after, on desktop and at phone width (390px). -->

## How to check it
<!-- Steps someone can follow on the live shop after merge. -->

## Risk
<!-- Tick one. See "High-risk areas" in CLAUDE.md. -->
- [ ] Low: wording, layout or styling of the storefront or account pages only
- [ ] Needs Kevin: touches checkout, prices or totals, payments, the quote PDF, login or permissions, email, the database, the catalogue seed, config, packages or deployment

## Checks
- [ ] Started from the latest `main`; no other open pull request changes the same pages
- [ ] `vendor/bin/phpunit` and `npm run build` pass
- [ ] Works at phone width without sideways scrolling
- [ ] No invented prices or details: unknown prices stay "Request a quote"
