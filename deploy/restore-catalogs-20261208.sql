-- One-time release step after checking catalog reachability. Never run on startup.
-- Preserve custom names, ordering, recommendations and home visibility.
UPDATE ytv_source_settings
SET enabled = TRUE,
    installed = TRUE,
    display_name = regexp_replace(display_name, '（需代理）$', ''),
    revision = revision + 1,
    updated_at = CURRENT_TIMESTAMP
WHERE source_key IN ('ryzy', 'ffzy', 'bfzy', 'lzi', 'dytt')
  AND (NOT enabled OR NOT installed OR display_name LIKE '%（需代理）')
RETURNING source_key, display_name, enabled, installed, revision;
