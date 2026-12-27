// Retention: audit entries older than the retention period and expired sessions are deleted.
// Client data (assessments, evidence, remediation) is kept for the contract and removed with the
// organisation (DELETE /api/orgs/:id); see docs/legal/RETENTION_SCHEDULE.md.
export async function pruneRetention(pool, cfg) {
  const audit = await pool.query("DELETE FROM audit_log WHERE at < now() - make_interval(days => $1)", [cfg.auditRetentionDays]);
  const sessions = await pool.query("DELETE FROM sessions WHERE expires_at < now()");
  await pool.query("DELETE FROM login_tickets WHERE expires_at < now()");
  await pool.query("DELETE FROM sso_states WHERE expires_at < now()");
  await pool.query("DELETE FROM rate_limits WHERE resets_at < now()");
  return { auditDeleted: audit.rowCount, sessionsDeleted: sessions.rowCount };
}
