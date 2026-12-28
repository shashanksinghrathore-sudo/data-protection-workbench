# Bundled third-party files

The workbench serves these from the app itself, not from a CDN, so a deployment works inside a
country's network without reaching outside it, and no third party can change the code clients run.
Each script is loaded with a subresource integrity hash, so a changed file is refused by the browser.

| File | Package (npm) | Licence |
|---|---|---|
| `docx-8.5.0.umd.js` | docx 8.5.0 | MIT |
| `xlsx-0.20.3.full.min.js` | xlsx (SheetJS) 0.20.3, from cdn.sheetjs.com | Apache-2.0 |
| `jspdf-4.2.1.umd.min.js` | jspdf 4.2.1 | MIT |
| `jspdf-autotable-5.0.9.min.js` | jspdf-autotable 5.0.9 | MIT |
| `jszip-3.10.1.min.js` | jszip 3.10.1 | MIT (dual MIT/GPL-3.0) |
| `pdfjs-6.5.438.legacy.min.mjs`, `pdfjs-6.5.438.legacy.worker.min.mjs` | pdfjs-dist 6.5.438 (legacy build, ES modules) | Apache-2.0 |
| `fonts.css`, `fonts/*.woff2` | @fontsource/plus-jakarta-sans 5.2.8 (Latin, Latin Extended) | SIL OFL 1.1 |

The files were taken from the npm registry packages (checked against each package's npm integrity
hash, recorded in `manifest.json`). SheetJS stopped publishing to npm, so it comes from the tarball on
its own CDN, `cdn.sheetjs.com`; the tarball's SHA-512 is recorded instead. pdf.js ships as ES modules,
which `web/app.js` loads as integrity-checked module scripts.
Licence texts are in `licenses/`.

## Checking

```bash
cd server && npm run verify-vendor
```

This also runs in the test suite. It fails if a file's hash differs from `manifest.json`, a file is
not listed, the integrity table in `app.js` is out of date, or a page loads anything from another origin.

## Updating a library

1. `npm pack <package>@<version>` in a scratch folder, and extract it. For SheetJS, download
   `https://cdn.sheetjs.com/xlsx-<version>/xlsx-<version>.tgz` instead, then regenerate the
   prototype's escaped copy (see `prototype/vendor/README.md`).
2. Copy the built file here with the version in its name, and its licence into `licenses/`.
3. Update `manifest.json` (version, npm integrity, file hash) and the `LIB` and `SRI` tables in `web/app.js`.
   A file's hash is `"sha384-" + base64(sha384(file))`, for example
   `openssl dgst -sha384 -binary FILE | openssl base64 -A`.
4. Run `npm run verify-vendor` and the export and file-reading steps in the browser.
