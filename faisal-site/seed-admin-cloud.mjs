import { database } from './admin-db.mjs';
import { seed } from './admin-content.mjs';

// Generate SQL from checked-in content only. Existing drafts remain intact on reruns.
const { sql } = database();
seed(sql);
const quote = value => value === null ? 'NULL' : "'" + value.replaceAll("'", "''") + "'";
const rows = sql.prepare('SELECT id, feature, title, content, published FROM study_admin_items ORDER BY rowid').all();
for (const {id, feature, title, content, published} of rows) {
  // Keep SQL literals on one line so Windows redirection cannot introduce CRLF inside JSON.
  const compact = JSON.stringify(JSON.parse(content));
  const live = published && JSON.parse(published);
  if (live) live.content = JSON.stringify(JSON.parse(live.content));
  console.log('INSERT INTO study_admin_items (id,feature,title,content,published) VALUES (' +
    [id,feature,title,compact,live && JSON.stringify(live)].map(quote).join(',') + ') ON CONFLICT(id) DO NOTHING;');
}
