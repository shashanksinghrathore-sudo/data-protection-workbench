# Prototype (browser only)

The Data Protection Workbench as published as a claude.ai artifact (the intellect& version). It runs entirely
in the browser: assessments are kept in that browser's local storage, and AI reading uses the
viewer's own Claude account through the artifact runtime.

These files are built from `web/`: run `node tools/build-prototype.mjs` and do not edit them here. The same command builds the
client version in `client/`. Without a server, the two versions exchange files by hand: the client saves a file, intellect& opens it.
Roles are enforced only in the hosted application, so give clients the client version's link, not this one.

To try it locally, serve this folder over HTTP (the page fetches its JSON files):

```bash
python3 -m http.server 8000 --directory prototype
```

Exports work; AI reading does not, because that needs the claude.ai artifact runtime.
