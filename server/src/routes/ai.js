// AI document reading, run on the server so the provider key never reaches the browser and each
// organisation's consent (ai_enabled) is enforced. Prompts and documents are not stored or logged.
import Anthropic from "@anthropic-ai/sdk";
import { Router } from "express";
import { z } from "zod";
import { methodology, prompts } from "../library.js";
import { audit, canAccessOrg, rateLimit } from "../security.js";

// Pull the first JSON object out of the model's reply (it may wrap it in a code fence).
export function parseJsonReply(text) {
  const t = String(text || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = t.indexOf("{"), end = t.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no_json");
  return JSON.parse(t.slice(start, end + 1));
}

export function aiRoutes(pool, cfg, { client } = {}) {
  const r = Router();
  const anthropic = client || (cfg.ai.enabled ? new Anthropic({ baseURL: cfg.ai.baseUrl }) : null);
  const limiter = rateLimit(pool, { windowMs: 60 * 60 * 1000, max: 60, key: (req) => "ai:" + req.user.id });

  r.post("/json", limiter, async (req, res) => {
    if (!anthropic) return res.status(503).json({ error: "ai_unavailable", message: "AI document reading is not set up on this deployment." });
    const body = z.object({ orgId: z.string().uuid(), kind: z.enum(["analyse", "ropa", "legal", "revise"]), name: z.string().trim().min(1).max(300), text: z.string().min(1).max(cfg.ai.maxPromptChars),
      columns: z.array(z.tuple([z.string().regex(/^\w{1,30}$/), z.string().max(300)])).min(1).max(120) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid", message: "The document is empty or too long for AI reading." });
    const { orgId, kind, name, text: doc, columns } = body.data;
    // The prompt is built here from fixed wording: the browser supplies only the document and the column list.
    const prompt = prompts[kind](methodology, { name, text: doc, columns });
    // Reviewing and redrafting documents is intellect&'s work, done before legal review.
    if (["legal", "revise"].includes(kind) && !["platform_admin", "consultant"].includes(req.user.role)) return res.status(403).json({ error: "forbidden", message: "Only intellect& staff can use this." });
    if (!(await canAccessOrg(pool, req.user, orgId))) return res.status(403).json({ error: "forbidden", message: "You do not have access to this organisation." });
    const org = (await pool.query("SELECT ai_enabled FROM organisations WHERE id = $1", [orgId])).rows[0];
    if (!org?.ai_enabled) return res.status(403).json({ error: "not_granted", message: "AI document reading is switched off for this organisation." });

    const started = Date.now();
    try {
      const stream = anthropic.beta.messages.stream({
        model: cfg.ai.model,
        max_tokens: 32000,
        output_config: { effort: cfg.ai.effort },
        // If the safety classifier declines, the API retries on a fallback model in the same call.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        messages: [{ role: "user", content: prompt }],
      });
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal") {
        await audit(pool, req, "ai_refused", { orgId, detail: { chars: prompt.length } });
        return res.status(422).json({ error: "refusal", message: "The AI declined to read this document." });
      }
      if (msg.stop_reason === "max_tokens") {
        return res.status(422).json({ error: "too_long", message: "The AI's answer was cut off. Split the document and try again." });
      }
      const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      let data;
      try { data = parseJsonReply(text); } catch { return res.status(502).json({ error: "bad_output", message: "The AI's answer could not be read. Try again." }); }
      await audit(pool, req, "ai_document_read", {
        orgId, detail: { chars: prompt.length, model: msg.model, ms: Date.now() - started, inputTokens: msg.usage?.input_tokens, outputTokens: msg.usage?.output_tokens },
      });
      res.json({ data });
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return res.status(429).json({ error: "rate_limited", message: "The AI service is busy. Try again shortly." });
      if (e instanceof Anthropic.APIConnectionError) return res.status(502).json({ error: "ai_unreachable", message: "The AI service could not be reached." });
      if (e instanceof Anthropic.APIError) {
        console.error("AI request failed", e.status, e.message);
        return res.status(502).json({ error: "ai_error", message: "The AI service returned an error." });
      }
      throw e;
    }
  });

  return r;
}
