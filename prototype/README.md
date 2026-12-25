# Prototype (browser only)

The Data Protection Workbench as published as a claude.ai artifact (version 10). It runs entirely
in the browser: assessments are kept in that browser's local storage, and AI reading uses the
viewer's own Claude account through the artifact runtime.

It is kept unchanged as the reference and demo copy, with the fictional example client
"Meridian Pay". The hosted application in `web/` and `server/` shares its logic: `web/app.js` is
this page's script with two small hooks.

To try it locally, serve this folder over HTTP (the page fetches its JSON files):

```bash
python3 -m http.server 8000 --directory prototype
```

Exports work; AI reading does not, because that needs the claude.ai artifact runtime.
