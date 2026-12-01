# Deployment reference — Silversky shop

How the Silversky ordering platform is deployed to production, which server-side
requirements must hold, and what the automated workflow checks. Secrets (the real DB
password, SSH key, etc.) live in the **off-repo** `production-config-reference.md` and in the
GitHub `production` environment's secrets — never in this repo.

## Hosting layout (cPanel, shared with omnispace3d.com)

The app runs in a **split layout** — the Laravel backend and the web-served public dir
are separate directories:

| Role | Path |
| --- | --- |
| Backend (Laravel app root) | `<home>/silverskyevents/silversky-core` (the `APP_DIR` secret) |
| Public web root (`shop.silverskyevents.com` document root) | `<home>/silverskyevents/shop` (the `PUBLIC_DIR` secret) |

`public/index.php` calls `$app->usePublicPath(__DIR__)` so, over the web, `public_path()`
resolves to the `shop/` dir and the Vite manifest / asset URLs resolve to the deployed
build. **Note:** the CLI entrypoint (`artisan` → `bootstrap/app.php`) does *not* set a
custom public path, so `php artisan storage:link` from the CLI would link the wrong
directory — the deploy workflow creates the storage symlink explicitly instead (see below).

Product images are written directly to `shop/images/products` by `ProductService` /
`ImageUploadService` (plain filesystem, `STATIC_PATH`), not through Laravel's `Storage`
facade. Nothing in the app currently uses the `public` storage disk, so the
`shop/storage` symlink is optional today; the workflow still creates it (correctly) for
hygiene because `FILESYSTEM_DISK=public`.

## Server `.env` (never deployed — lives on the server)

Deploys abort if `silversky-core/.env` is missing or still holds the dev DB defaults.
Required / recommended production values:

```dotenv
APP_ENV=production
APP_DEBUG=false
APP_URL=https://shop.silverskyevents.com
APP_KEY=base64:...            # generate once with `php artisan key:generate`; do NOT
                              # rotate it on a DB that holds data encrypted under another key
APP_TIMEZONE=Africa/Nairobi
LOG_LEVEL=error

# Custom DB keys (NOT Laravel's DB_DATABASE/DB_USERNAME/DB_PASSWORD):
DB_HOST=localhost
DB_NAME=<cpaneluser>_silverskyshop
DB_USER=<cpaneluser>_silversky
DB_PASS=<the database password>

SESSION_DRIVER=file           # or database (needs the sessions table)
SESSION_ENCRYPT=true
SESSION_DOMAIN=shop.silverskyevents.com   # match the host exactly — NO leading dot
SESSION_SECURE_COOKIE=true    # HTTPS-only cookie

QUEUE_CONNECTION=sync         # no persistent worker on shared hosting
CACHE_STORE=file
FILESYSTEM_DISK=public

# Printed on the quote/invoice PDF (config/quote.php). Real values live here only.
QUOTE_COMPANY_PIN=...
QUOTE_COMPANY_PHONE=...
QUOTE_ACCOUNT_KES=...
QUOTE_ACCOUNT_USD=...
QUOTE_BANK_BRANCH=...
QUOTE_BANK_CODE=...
QUOTE_BRANCH_CODE=...
QUOTE_SWIFT=...
QUOTE_PAYBILL=...
```

**Before the first deploy from this repository, add the `QUOTE_*` values to the server
`.env`** (the KRA PIN, phone, NCBA KES/USD accounts, branch, bank and branch codes,
SWIFT and M-Pesa paybill that the quote PDF showed before). Without them the quote
PDF shows those fields blank. Run `php artisan config:cache` after editing `.env`.

### Gotchas that have bitten us

- **SMTP is NOT in `.env`.** Order/notification email is sent by `core/Mailer.php`
  (PHPMailer), which reads SMTP from the **admin Settings page** (DB): `smtp_host`,
  `smtp_port`, `smtp_encryption` (`ssl` for port 465, `tls` for 587), `smtp_username`,
  `smtp_password`, `smtp_from_address`, `smtp_from_name`. The Laravel `MAIL_*` vars are
  inert for transactional mail.
- **`SESSION_DOMAIN` leading dot** (`.shop.silverskyevents.com`) causes 419/CSRF and
  login-loop errors. Use the bare host, no dot.
- **`APP_KEY` rotation** breaks decryption of anything already encrypted under the old
  key. Keep it stable.
- **DB credentials unset** → Laravel falls back to `root`/no-password/`omnishop_db` and
  `artisan migrate` dies with "Access denied for user 'root'". The deploy preflight
  catches this.

## How a deploy runs

`.github/workflows/deploy.yml` fires on push to `main` (or manual dispatch):

1. **Test** — reuses `test.yml` (full PHPUnit suite + branding/secret checks). Deploy is
   gated on it.
2. **Build** — `composer install --no-dev --optimize-autoloader`, `npm ci && npm run
   build` (Vite → `public/build`).
3. **Ship** — `backend.tar.gz` (app, minus `.env`/`vendor`/`public`/tests/docs) and
   `public.tar.gz` (incl. the Vite build) are scp'd and extracted into the two dirs.
4. **Configure on server** — preflight checks → migrate → seed assistant content →
   permissions + storage symlink → cache rebuild → post-deploy verification (below).

### Preflight checks (fail the deploy early)

- `silversky-core/.env` exists, has a non-empty `DB_PASS`, and is not still on the
  `omnishop_db` default.
- `.env` carries a non-empty `APP_KEY` and an `APP_URL`; warns if `APP_ENV` isn't
  `production` or `APP_DEBUG` isn't `false`.
- Required PHP extensions present: `pdo_mysql`, `mbstring`, `gd`, `xml`, `dom`, `bcmath`,
  `ctype`, `json`, `fileinfo`, `openssl`.
- `storage/` and `bootstrap/cache/` exist and are writable.

### Commands the deploy runs

```
composer install --no-dev --optimize-autoloader
php artisan migrate --force
php artisan db:seed --class=AssistantContentSeeder --force   # idempotent
# storage dirs + symlink (shop/storage -> silversky-core/storage/app/public)
chmod -R 775 storage bootstrap/cache
php artisan cache:clear && config:clear && view:clear
php artisan config:cache && route:cache
```

### Post-deploy verification (fails the deploy if broken)

- `public/build/manifest.json` present (Vite build actually shipped).
- `shop/index.php`, `vendor/autoload.php`, `config.php`, `core/Branding.php` present.
- `shop/brand/logo-standard.svg` and `shop/images/products/` present (warn only).
- The `/up` health route boots the framework cleanly (`php artisan` can bootstrap).

## Manual deploy / recovery

From `silversky-core` on the server, after uploading files:

```bash
php artisan migrate --force
php artisan db:seed --class=AssistantContentSeeder --force
mkdir -p storage/app/public storage/framework/{cache,sessions,views} bootstrap/cache
[ -e ../shop/storage ] || ln -s "$(pwd)/storage/app/public" ../shop/storage
chmod -R 775 storage bootstrap/cache
php artisan config:clear && php artisan config:cache && php artisan route:cache
curl -sf https://shop.silverskyevents.com/up    # expect HTTP 200
```

After editing the server `.env`, always run `php artisan config:clear` (and
`config:cache`) — cached config otherwise keeps the old values.

## GitHub secrets and collaborators

The deploy job runs in the **`production` environment** (repo › Settings › Environments ›
`production`). Keep every deploy secret there, not in repository secrets, and under
*Deployment branches and tags* allow only `main`, so a workflow edited on another branch
can't read them:

| Secret | Value |
| --- | --- |
| `SSH_PRIVATE_KEY`, `SSH_HOST`, `SSH_USER`, `SSH_PORT` | the deploy SSH key and server |
| `APP_DIR` | absolute path of the Laravel app root on the server |
| `PUBLIC_DIR` | absolute path of the `shop.silverskyevents.com` document root |

The repository is public, so its Actions logs are public too. Never echo secrets or
server paths in a workflow step (secrets are masked automatically; plain values are not).

The Silver Sky team works through Claude Code as the `Omnispace3D` GitHub account
(collaborator, write access) and follows `CLAUDE.md`: branch, pull request, Kevin merges.
A branch ruleset on `main` enforces it: pull request with 1 approval and Code Owner
review, the `test` check must pass, no force pushes or deletion, Kevin on the bypass list.
