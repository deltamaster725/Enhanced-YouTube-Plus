# Interface languages

Interface language and author-provided video translations are independent. `src/interface-language.ts` resolves the saved preference against the browser UI language and preferred languages. Regional tags use their base language; Norwegian Bokmål and Nynorsk fall back to Norwegian. An unsupported language falls back to English.

The saved key is `yte:interface-language:v1`. It is included in local backups. Language changes update the current UI without remounting an editor or discarding drafts. Editors wait for the initial preference before mounting.

`public/locales/<language>.json` contains a `schemaVersion`, a language code, and a `messages` object. Keys are source messages. The background script reads only bundled files and returns validated catalogs to the UI. Missing strings use the bundled English catalog. User notes, chapter titles, and author content are not translated by this mechanism.

`src/interface-dynamic.ts` recognizes a fixed set of diagnostic templates from `englishDynamicMessages`. It translates the surrounding message while keeping chapter titles, names, and numeric bounds literal. Timeline controls use the interface's writing direction; chronological tracks retain left-to-right time order.

Placeholders such as `{value0}` must be preserved exactly, including their repetition count. Release packaging rejects missing packs or messages and invalid placeholders:

```sh
node scripts/check-interface-languages.mjs --release
```

For an inventory or translation source export:

```sh
node scripts/check-interface-languages.mjs
node scripts/check-interface-languages.mjs --missing=fr
node scripts/check-interface-languages.mjs --export
```

Exports go to the ignored `store-output/i18n` directory. Generated evidence and internal work files are not part of the public distribution.

Most language packs were prepared offline with [MADLAD-400](https://huggingface.co/google/madlad400-3b-mt), using CTranslate2. Model weights and the generation environment are not bundled with the extension. Core English copy has manual translations; other languages can be improved by contributors.

The website has separate Russian, English, and Spanish copy in `website/`. Its language selector is independent from extension storage.
