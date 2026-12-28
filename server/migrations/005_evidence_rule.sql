-- Evidence can be linked to every kind of rating: sector requirements, whole instruments, data management domains and AI requirements.
ALTER TABLE evidence_links DROP CONSTRAINT evidence_links_kind_check;
ALTER TABLE evidence_links ADD CONSTRAINT evidence_links_kind_check CHECK (kind IN ('law','area','req','inst','dm','ai','rfi','ropa','action','gap'));
