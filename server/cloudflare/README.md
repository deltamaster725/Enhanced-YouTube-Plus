# Cloudflare Workers + D1

This guide is for deploying your own author-project service. It is not required to install or use the GitHub extension download.

From the repository root, build the shared validators:

```sh
node server/build.mjs
```

Then, from `server/cloudflare`:

```sh
pnpm dlx wrangler@4.169.0 login
pnpm dlx wrangler@4.169.0 d1 create enhanced-youtube-plus
```

Add your returned `database_id` to the `d1_databases` entry in `wrangler.jsonc`. The public configuration intentionally does not contain an account's database ID. Apply migrations, add the verification key, and deploy:

```sh
pnpm dlx wrangler@4.169.0 d1 migrations apply DB --remote
pnpm dlx wrangler@4.169.0 secret put YOUTUBE_API_KEY
pnpm dlx wrangler@4.169.0 deploy
```

Use the Workers Free plan. This implementation does not require R2 or a paid subscription. The YouTube Data API v3 key belongs only in the Worker secret; restrict it to that API. The service refuses publication if verification is unavailable. Never add the key to extension files or Git.

The API verifies public or unlisted video descriptions. Private videos are available for local projects but cannot be verified with an API key. See [the publication protocol](../../docs/PUBLICATION-SERVER.md) for routes, payloads, and revision handling.

## Runtime configuration

`DB` binds the D1 database. `WRITE_LIMITER` allows up to 10 write operations per minute per IP and Cloudflare location; it is an approximate limit, not a global quota. A deployed Worker without this binding refuses writes. CORS allows extension access and does not replace author verification.

Requests are limited to 1 MiB. Private bearer tokens and public description markers are separate. Token hashes are stored in D1, bound to one video, and expire after 24 hours. An hourly cron removes expired proofs and clears YouTube channel metadata older than 29 days. Author content remains until the publication is deleted; tombstones retain its revision after deletion. Clearing metadata does not discard an author project.

`GET /health` checks the database connection. Free infrastructure quotas or network restrictions can temporarily make the shared service unavailable. The extension's local tools remain available.

After deployment, set `publicationEndpoint` in your distribution configuration under `store/` and rebuild. The directory name is historical: downloads are distributed through GitHub. Server code alone does not change an already-downloaded ZIP. Viewers still choose whether to enable the service and grant its host permission.
