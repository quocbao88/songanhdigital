import {drafts} from './drafts.mjs';

const [id, action, ...extra] = process.argv.slice(2);
const db = drafts();
try {
  if (!id) {
    const rows = db.prepare('SELECT id, data, approved FROM drafts ORDER BY id').all();
    for (const row of rows) {
      let status = 'chờ duyệt';
      if (row.approved) status = 'đã duyệt';
      console.log(`${row.id} · ${JSON.parse(row.data).title} · ${status}`);
    }
  } else {
    if (extra.length || (action && action !== '--approve')) throw new Error('Dùng: npm run review -- <id> [--approve]');
    if (!action) {
      const row = db.prepare('SELECT data FROM drafts WHERE id = ?').get(id);
      if (!row) throw new Error('Không tìm thấy bản nháp');
      console.log(JSON.stringify(JSON.parse(row.data), null, 2));
    } else {
      const {changes} = db.prepare('UPDATE drafts SET approved = 1 WHERE id = ?').run(id);
      if (!changes) throw new Error('Không tìm thấy bản nháp');
      console.log(`Đã duyệt ${id}`);
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
