// Evidence files: upload, list, link, download and delete.
import crypto from "node:crypto";
import express, { Router } from "express";
import { z } from "zod";
import { tx } from "../db.js";
import { toDate, today } from "../dates.js";
import { STAFF, audit, canAccessOrg } from "../security.js";

export const MAX_EVIDENCE_BYTES = 25 * 1024 * 1024;
const uuid = z.string().uuid();
const KINDS = ["law", "area", "req", "inst", "dm", "ai", "rfi", "ropa", "action", "gap", "request"];
const link = z.object({ kind: z.enum(KINDS), ref: z.string().trim().min(1).max(200) });

// Allowed file types, checked by extension and by the file's first bytes.
const ZIP = (b) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
const OLE = (b) => b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0;
const TEXT = (b) => !b.includes(0) && isUtf8(b);
const TYPES = {
  pdf: ["application/pdf", (b) => b.subarray(0, 5).toString("latin1") === "%PDF-"],
  docx: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", ZIP],
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ZIP],
  pptx: ["application/vnd.openxmlformats-officedocument.presentationml.presentation", ZIP],
  doc: ["application/msword", OLE],
  xls: ["application/vnd.ms-excel", OLE],
  csv: ["text/csv", TEXT],
  txt: ["text/plain", TEXT],
  md: ["text/markdown", TEXT],
  png: ["image/png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  jpg: ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  jpeg: ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
};
function isUtf8(b) { try { new TextDecoder("utf-8", { fatal: true }).decode(b); return true; } catch { return false; } }

export function fileType(filename, buf) {
  const ext = (String(filename).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1];
  const t = TYPES[ext];
  if (!t) return { error: `Files of this type cannot be kept as evidence. Allowed: ${Object.keys(TYPES).join(", ")}.` };
  if (!t[1](buf)) return { error: "The file's content does not match its extension." };
  return { contentType: t[0] };
}

const cleanName = (s) => String(s).replace(/[\u0000-\u001f\u007f"\\/]/g, "_").replace(/^\.+/, "_").slice(0, 200) || "file";
const out = (e) => ({
  id: e.id, orgId: e.org_id, assessmentId: e.assessment_id, filename: e.filename, contentType: e.content_type, size: Number(e.size_bytes),
  sha256: e.sha256, note: e.note, uploadedAt: e.uploaded_at, uploadedBy: e.uploaded_by_email || null, links: e.links || [], scan: e.scan_status,
  expiresOn: toDate(e.expires_on), expired: !!e.expires_on && toDate(e.expires_on) < today(),
});

export function evidenceRoutes(pool, storage, scanner = null) {
  const r = Router();
  const unavailable = (res) => res.status(503).json({ error: "evidence_unavailable", message: "Evidence storage is not set up on this deployment." });

  async function loadFile(req, res) {
    const id = uuid.safeParse(req.params.id);
    if (!id.success) { res.status(404).json({ error: "not_found", message: "No such file." }); return null; }
    const { rows } = await pool.query("SELECT * FROM evidence_files WHERE id = $1 AND deleted_at IS NULL", [id.data]);
    const f = rows[0];
    if (!f || !(await canAccessOrg(pool, req.user, f.org_id))) { res.status(404).json({ error: "not_found", message: "No such file." }); return null; }
    return f;
  }

  async function checkLinks(orgId, links) {
    // Links to actions and evidence requests must point at one of the same organisation.
    for (const [kind, table] of [["action", "remediation_actions"], ["request", "evidence_requests"]]) {
      const ids = new Set(links.filter((l) => l.kind === kind).map((l) => l.ref));
      if (!ids.size) continue;
      if (![...ids].every((a) => uuid.safeParse(a).success)) return false;
      const { rowCount } = await pool.query(`SELECT 1 FROM ${table} WHERE id = ANY($1) AND org_id = $2`, [[...ids], orgId]);
      if (rowCount !== ids.size) return false;
    }
    return true;
  }

  // Upload: the request body is the file itself; name and links come in headers and the query.
  r.post("/evidence", express.raw({ type: () => true, limit: MAX_EVIDENCE_BYTES }), async (req, res) => {
    if (!storage) return unavailable(res);
    const q = z.object({ org: uuid, assessment: uuid.optional(), links: z.string().max(4000).optional(), note: z.string().max(1000).optional() }).safeParse(req.query);
    if (!q.success) return res.status(400).json({ error: "invalid", message: "Choose an organisation for the file." });
    if (!(await canAccessOrg(pool, req.user, q.data.org))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    let filename;
    try { filename = cleanName(decodeURIComponent(req.get("X-File-Name") || "")); } catch { filename = ""; }
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!filename || !buf.length) return res.status(400).json({ error: "invalid", message: "The file is empty or has no name." });
    const t = fileType(filename, buf);
    if (t.error) return res.status(415).json({ error: "unsupported_type", message: t.error });
    if (scanner) {
      let verdict;
      try { verdict = await scanner.scan(buf); }
      catch (e) { console.error("Malware scan failed:", e.message); return res.status(503).json({ error: "scan_unavailable", message: "The file could not be checked for malware, so it was not stored. Try again shortly." }); }
      if (!verdict.clean) {
        await audit(pool, req, "evidence_malware_refused", { orgId: q.data.org, detail: { signature: String(verdict.name).slice(0, 100) } });
        return res.status(422).json({ error: "malware", message: "Malware was found in this file, so it was not stored." });
      }
    }
    let links = [];
    if (q.data.links) {
      const parsed = z.array(link).max(50).safeParse(q.data.links.split(",").filter(Boolean).map((s) => { const i = s.indexOf(":"); return { kind: s.slice(0, i), ref: decodeURIComponent(s.slice(i + 1)) }; }));
      if (!parsed.success) return res.status(400).json({ error: "invalid", message: "Invalid evidence links." });
      links = parsed.data;
    }
    if (!(await checkLinks(q.data.org, links))) return res.status(400).json({ error: "invalid", message: "A link points outside this organisation." });
    if (q.data.assessment) {
      const { rows } = await pool.query("SELECT org_id FROM assessments WHERE id = $1", [q.data.assessment]);
      if (rows[0]?.org_id !== q.data.org) return res.status(400).json({ error: "invalid", message: "The assessment belongs to another organisation." });
    }
    const sha = crypto.createHash("sha256").update(buf).digest("hex");
    const key = await storage.put(buf);
    try {
      const row = await tx(pool, async (c) => {
        const f = (await c.query(
          `INSERT INTO evidence_files (org_id, assessment_id, filename, content_type, size_bytes, sha256, storage_key, note, uploaded_by, scan_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
          [q.data.org, q.data.assessment || null, filename, t.contentType, buf.length, sha, key, q.data.note || "", req.user.id, scanner ? "clean" : "not_scanned"])).rows[0];
        for (const l of links) await c.query("INSERT INTO evidence_links (evidence_id, kind, ref) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [f.id, l.kind, l.ref]);
        return f;
      });
      await audit(pool, req, "evidence_uploaded", { orgId: q.data.org, target: row.id, detail: { size: buf.length, type: t.contentType, links: links.length } });
      res.status(201).json({ evidence: out({ ...row, uploaded_by_email: req.user.email, links }) });
    } catch (e) {
      await storage.remove(key).catch(() => {});
      throw e;
    }
  });

  r.get("/evidence", async (req, res) => {
    const q = z.object({ org: uuid, assessment: uuid.optional(), kind: z.enum(KINDS).optional(), ref: z.string().max(200).optional() }).safeParse(req.query);
    if (!q.success) return res.status(400).json({ error: "invalid", message: "Choose an organisation." });
    if (!(await canAccessOrg(pool, req.user, q.data.org))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    const { rows } = await pool.query(
      `SELECT e.*, u.email AS uploaded_by_email,
              COALESCE(json_agg(json_build_object('kind', l.kind, 'ref', l.ref) ORDER BY l.kind, l.ref) FILTER (WHERE l.kind IS NOT NULL), '[]') AS links
         FROM evidence_files e
         LEFT JOIN users u ON u.id = e.uploaded_by
         LEFT JOIN evidence_links l ON l.evidence_id = e.id
        WHERE e.org_id = $1 AND e.deleted_at IS NULL
          AND ($2::uuid IS NULL OR e.assessment_id = $2)
          AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM evidence_links x WHERE x.evidence_id = e.id AND x.kind = $3 AND ($4::text IS NULL OR x.ref = $4)))
        GROUP BY e.id, u.email ORDER BY e.uploaded_at DESC LIMIT 5000`,
      [q.data.org, q.data.assessment || null, q.data.kind || null, q.data.ref || null]);
    res.json({ evidence: rows.map(out) });
  });

  r.get("/evidence/:id/download", async (req, res) => {
    if (!storage) return unavailable(res);
    const f = await loadFile(req, res);
    if (!f) return;
    const buf = await storage.get(f.storage_key);
    await audit(pool, req, "evidence_downloaded", { orgId: f.org_id, target: f.id });
    res.set({
      "Content-Type": f.content_type,
      "Content-Disposition": `attachment; filename="${cleanName(f.filename).replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    });
    res.send(buf);
  });

  r.patch("/evidence/:id", async (req, res) => {
    const body = z.object({ note: z.string().max(1000).optional(), links: z.array(link).max(50).optional(), expiresOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((s) => !isNaN(new Date(s + "T00:00:00Z")) && new Date(s + "T00:00:00Z").toISOString().startsWith(s)).nullable().optional() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "Invalid request." });
    const f = await loadFile(req, res);
    if (!f) return;
    if (body.data.links && !(await checkLinks(f.org_id, body.data.links))) return res.status(400).json({ error: "invalid", message: "A link points outside this organisation." });
    // The expiry decides whether a rating still counts, so the client cannot move it.
    if (body.data.expiresOn !== undefined && !STAFF.includes(req.user.role)) return res.status(403).json({ error: "forbidden", message: "Only an intellect& consultant can set when evidence expires." });
    await tx(pool, async (c) => {
      if (body.data.note !== undefined) await c.query("UPDATE evidence_files SET note = $2 WHERE id = $1", [f.id, body.data.note]);
      if (body.data.expiresOn !== undefined) await c.query("UPDATE evidence_files SET expires_on = $2 WHERE id = $1", [f.id, body.data.expiresOn]);
      if (body.data.links) {
        await c.query("DELETE FROM evidence_links WHERE evidence_id = $1", [f.id]);
        for (const l of body.data.links) await c.query("INSERT INTO evidence_links (evidence_id, kind, ref) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [f.id, l.kind, l.ref]);
      }
    });
    await audit(pool, req, "evidence_updated", { orgId: f.org_id, target: f.id, detail: { links: body.data.links?.length, expiresOn: body.data.expiresOn } });
    res.json({ ok: true });
  });

  // Deletes the stored file immediately. The database row stays, marked deleted, for the audit trail.
  r.delete("/evidence/:id", async (req, res) => {
    const f = await loadFile(req, res);
    if (!f) return;
    const mayDelete = ["platform_admin", "consultant", "client_admin"].includes(req.user.role) || f.uploaded_by === req.user.id;
    if (!mayDelete) return res.status(403).json({ error: "forbidden", message: "Only the person who uploaded a file, or an admin, can delete it." });
    await pool.query("UPDATE evidence_files SET deleted_at = now(), deleted_by = $2 WHERE id = $1", [f.id, req.user.id]);
    if (storage) await storage.remove(f.storage_key);
    await audit(pool, req, "evidence_deleted", { orgId: f.org_id, target: f.id, detail: { sha256: f.sha256 } });
    res.json({ ok: true });
  });

  return r;
}
