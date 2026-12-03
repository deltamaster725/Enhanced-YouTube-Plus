# Website languages

The public Tilda landing page, help page, and privacy page support Russian, English, and Spanish. It detects the browser's preferred languages and offers a persistent manual selector. Unsupported languages fall back to English.

`translations.json` contains translations of the landing page's text and accessible labels. An optional `ru` value updates older Russian source copy in existing Tilda blocks, so a release change can use the same text dictionary for all three languages. `documents.json` contains the help and privacy copy in all three languages. `locale-runtime.js` updates text without replacing interactive elements or changing link destinations. Translations are bundled with the page; visitor text is never sent to a translation service.

Generate the Tilda HTML block from the repository root:

```sh
node scripts/build-website-language-block.mjs
```

Add the generated block once to the page's HTML, save, and publish in Tilda. In the Vibe editor, previews use isolated frames; verify the complete page at its published URL. When editing Russian copy, update its matching translation keys as well.
