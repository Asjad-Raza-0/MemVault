-- Deduplicate existing links and enforce uniqueness on (src, dst, rel)
DELETE FROM links
WHERE id NOT IN (
  SELECT MIN(id) FROM links GROUP BY src, dst, rel
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_links_unique ON links(src, dst, rel);
