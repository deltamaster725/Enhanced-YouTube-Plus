# Shared author project API

Version 2.0 uses Cloudflare Workers and D1. The distribution profile targets `https://enhanced-youtube-plus.enhancedyoutube.workers.dev`; users enable the service explicitly. Installing the extension does not require a server account or API key. Older 1.0 downloads remain local-only.

For your own deployment, follow [the Cloudflare guide](../server/cloudflare/README.md). A separate Node.js/SQLite backend remains available for development and self-hosting.

## Author verification

`POST /v1/videos/{videoId}/challenge` returns a public `marker`, a separate private bearer `token`, and a 24-hour expiry. The author adds only the marker as its own line in that video's YouTube description. Never put the bearer token in the description or share it with another person.

Each publication or deletion checks the description through the YouTube Data API. Public and unlisted videos are supported; private videos cannot be verified with the service's API key. Private projects remain available for local editing and JSON transfer. There is no client-side API key, extension account, or verification bypass.

The extension stores author tokens locally, outside backups, and does not expose them to the YouTube page. The Worker stores token hashes. Both the token and its marker are bound to one video. The author can remove the description line after publishing; another write requires a valid token and the matching line in the description again.

## Endpoints

| Method and path | Behavior |
| --- | --- |
| `GET /health` | Checks the service and database connection. |
| `POST /v1/videos/{videoId}/challenge` | Creates the author verification token and public marker. |
| `GET /v1/videos/{videoId}` | Returns the public project with its revision and channel metadata. A missing or deleted publication returns 404 with the current revision. |
| `PUT /v1/videos/{videoId}` | Publishes a validated project using author verification and the expected revision. |
| `DELETE /v1/videos/{videoId}` | Removes public content while retaining a revision tombstone. |

Writes require `Authorization: Bearer <token>` and `If-Match: <revision>`. Use revision 0 only for a video with no previous publication. Read the current revision before publishing. A conflict returns 409 and leaves the existing project intact; compare changes before trying again. Revisions advance atomically, including after deletion.

A PUT uses `Content-Type: application/json` and a project object containing `schemaVersion: 1`, `videoId`, and `chapters` and/or `localization`. The server validates video IDs, timing, chapter structure, and visual elements. It serializes only approved author-project fields. Personal viewer notes, bookmarks, appearance settings, and unsaved editor changes are excluded. Request bodies are limited to 1 MiB.

Common responses are 400 for invalid project data, 401 for a missing or expired token, 403 for a missing verification marker, 409 for a revision conflict, 413 for a large request, 415 for an unsupported content type, 428 for a missing revision, 429 for rate limiting, and 503 when verification is unavailable. Verification failures do not replace the saved project.

## Extension behavior

Viewers can enable the configured service directly in the panel's author-project section. The author editor also has connection settings. The browser requests access only to the configured endpoint. Requests begin after explicit opt-in; disabling the service works after host permission is revoked as well.

Authors save their project, request a marker, add it to the description in YouTube Studio, read the current revision, and publish from the editor. Deletion is a separate action. A development build can use a custom HTTPS endpoint; localhost HTTP is permitted for development. Distribution builds use their compiled endpoint.

Chapter priority is local project, shared project, description, then available YouTube sources. Local visual projects also take precedence. Shared documents do not overwrite saved local projects. Local tools remain available during service outages; a failed refresh may leave the last received project visible with an error message.

The service receives requested video IDs and ordinary connection data, including IP addresses. Publishing makes the author project accessible by video ID. YouTube metadata is refreshed when required; expired proofs and stale channel metadata are cleaned periodically. See the [privacy page](https://seldom-skillful-bowling.tilda.ws/privacy).

## Alternative Node.js backend

From the repository root, with Node.js 24 and project dependencies installed:

```powershell
node server/build.mjs
$env:YOUTUBE_API_KEY = '<server-side YouTube Data API v3 key>'
node server/start.mjs
```

The default listener is `127.0.0.1:8787`. `HOST`, `PORT`, and `YTE_DATABASE` configure the listener and SQLite path. For external access, provide HTTPS, request limits, and body-size limits at the reverse proxy. Keep API keys outside the repository and extension. Run one Node.js service process; its built-in rate limiter is process-local. Back up a running database using SQLite backup, or stop the service before copying the database and its WAL/SHM files.
