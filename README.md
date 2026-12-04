# Enhanced YouTube+

Version 2.0 source. An open-source browser extension for nested chapters, timestamped notes, playback tools, and a personalized YouTube interface. Licensed under MIT.

[Website](https://seldom-skillful-bowling.tilda.ws/) · [Help](https://seldom-skillful-bowling.tilda.ws/help) · [Privacy](https://seldom-skillful-bowling.tilda.ws/privacy) · [Downloads](https://github.com/deltamaster725/Enhanced-YouTube-Plus/releases/latest)

## Install

1. [Download the installable ZIP](https://github.com/deltamaster725/Enhanced-YouTube-Plus/releases/latest/download/Enhanced-YouTube-Plus-2.0.0.zip) and extract it to a permanent folder.
2. Open `edge://extensions` or `chrome://extensions`, enable **Developer mode**, and choose **Load unpacked**. Select the `extension` folder inside the extracted archive.
3. Open YouTube. For an existing tab, click the extension icon and choose **Open panel**. Button labels follow your selected interface language.

**Do not install the GitHub “Code → Download ZIP” archive:** it contains source code, not a compiled extension. A “manifest is missing” error for `Enhanced-YouTube-Plus-main` means you selected the source folder. Use the release ZIP and select its `extension` subfolder, which contains `manifest.json`.

Settings are saved automatically in the browser. Closing the panel, restarting the browser, and reloading or updating the same installation preserve them. Do not remove the extension or move it to a different folder to update it.

Keep the extracted folder. To update, replace its files and click **Reload** on the extension card. Save any unsaved editor changes before refreshing YouTube. Export a backup before switching to a separate installation: different extension IDs have separate storage.

No extension account or API key is required for local use. GitHub is the distribution channel. Downloaded packages are installed manually.

## Features

- Nested chapters on the player timeline, expandable chapter trees, timeline zoom, and precise seeking.
- Timestamped notes, bookmarks, A–B repeat, and playback position recovery.
- Optional colors, backgrounds, transparency, and outlines across supported YouTube pages and the extension panel.
- Author tools for chapter projects, timed overlays, and translated video annotations.
- Configurable sidebar items, a compact sidebar, and optional Shorts filtering. When Shorts are hidden, the extension logo replaces its sidebar entry and opens the panel.
- Local JSON backups and project transfer.
- Automatic interface language selection, a persistent manual choice, and bundled language packs for 113 language options.

Language packs are prepared offline; the extension does not send your text to a translation service. Many translations are machine-generated. Corrections are welcome through GitHub Issues or pull requests.

Personal notes, bookmarks, and appearance settings stay in local browser storage. Site customization is optional.

## Shared author projects

The source includes a Cloudflare Workers + D1 service for author projects. Author publication requires a temporary verification line in the video's YouTube description. Viewers opt into connecting to the service; the service receives video IDs and network addresses. Personal viewer notes are not published.

Version 2.0 connects to the configured Cloudflare service after you opt in. Viewers can enable it directly in the panel's author-project section; opening the author editor is optional. Older 1.0.0 downloads use local projects and JSON transfer. Installing new source files does not update a previously downloaded ZIP. Video verification through the YouTube Data API requires a public or unlisted video; private projects can still be edited and exported locally. See [the Cloudflare deployment guide](server/cloudflare/README.md) and [publication protocol](docs/PUBLICATION-SERVER.md).

## Build from source

Use Node.js 24 and pnpm 10.32.1:

```sh
pnpm install --frozen-lockfile
pnpm run check
```

Load `dist` as an unpacked extension using the steps above. This development build allows a custom publication service. For a distribution build with the configured service and restricted optional host permissions:

```sh
node scripts/build-store.mjs
node scripts/check-store.mjs
```

On Windows, create the installable GitHub archive with:

```powershell
./scripts/package-github.ps1
```

A development preview can be built with `./scripts/package-github.ps1 -Preview`. Release packaging requires complete bundled translations for every language offered by the picker. Preview archives are labeled separately and may have incomplete language packs.

The `build-store` name is historical; release downloads are distributed through GitHub. The build prints the output directory. Output directories must be empty.

## Development

`src/` contains TypeScript, React, and data models; `public/` contains extension resources; `scripts/` contains build and validation tools; `server/` contains publication backends; `store/` contains public distribution configuration; `docs/` contains user and developer guides.

```sh
pnpm run typecheck
pnpm run test:chapters
pnpm run test:data
pnpm run test:creator
pnpm run test:publication-client
node server/build.mjs
node scripts/test-cloudflare.mjs
```

Browser integration checks require an available browser and the relevant tooling. Unit checks cannot guarantee compatibility with every future YouTube change. See [CONTRIBUTING.md](CONTRIBUTING.md) and [interface language maintenance](docs/INTERFACE-LANGUAGES.md).

## Support

Use [GitHub Issues](https://github.com/deltamaster725/Enhanced-YouTube-Plus/issues) or enhancedyoutube@gmail.com. Do not attach passwords, verification tokens, API keys, or private backups. Pull requests are welcome. Report security issues according to [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). See [third-party notices](THIRD-PARTY-NOTICES.txt).

Independent project; not an official YouTube or Google product.
