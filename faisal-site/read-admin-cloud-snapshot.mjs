import { readFileSync } from 'node:fs';
import { database } from './admin-db.mjs';
import { snapshot } from './admin-content.mjs';

const [response] = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''));
if (!response?.success || !Array.isArray(response.results)) throw new Error('Database preview unavailable.');
const {sql} = database();
const insert = sql.prepare('INSERT INTO study_admin_items(id,feature,title,content,published,revision) VALUES(?,?,?,?,?,?)');
for (const row of response.results) insert.run(row.id,row.feature,row.title,row.content,row.published,row.revision);
process.stdout.write(JSON.stringify(snapshot(sql)));
