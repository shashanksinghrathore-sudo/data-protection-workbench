# Files the claude.ai prototype loads

The prototype loads SheetJS from this folder, because SheetJS 0.20.3 is on no CDN the artifact may
load from. It loads pdf.js 6.5.438 from jsDelivr with integrity hashes; those files are byte-identical
to `web/vendor/`.

- `xlsx-0.20.3.full.min.escaped.js` is `web/vendor/xlsx-0.20.3.full.min.js` with each raw control byte
  rewritten as a `\xNN` escape, which the artifact host requires for text files. All the bytes sit
  inside string literals, so the code is unchanged. A comparison found the same 34 code-page tables,
  and the same output for every format written and read back.

Regenerate the escaped file after any SheetJS update:

```bash
python3 -c "import sys;b=open(sys.argv[1],'rb').read();open(sys.argv[2],'wb').write(b''.join(('\\\\x%02x'%c).encode() if c<32 and c not in (9,10,13) else bytes([c]) for c in b))" web/vendor/xlsx-0.20.3.full.min.js prototype/vendor/xlsx-0.20.3.full.min.escaped.js
```
