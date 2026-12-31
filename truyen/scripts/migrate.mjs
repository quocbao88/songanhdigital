import {createHash, randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {fileURLToPath} from 'node:url';
import lot1 from '../content/lot1.mjs';
import lot2 from '../content/lot2.mjs';
import lot3 from '../content/lot3.mjs';
import lot4 from '../content/lot4.mjs';
import lot5 from '../content/lot5.mjs';
import lot6 from '../content/lot6.mjs';
import lot7 from '../content/lot7.mjs';
import lot8 from '../content/lot8.mjs';
import {expand, expandedStories} from '../content/expanded.mjs';
import {drafts, localDir} from './drafts.mjs';
import samples from './samples.mjs';
import {imageUrl, storybooksIndex, storyUrl, supportedLicense} from './sources.mjs';

const flags = process.argv.slice(2);
const lots = new Map([['--lot1', lot1], ['--lot2', lot2], ['--replace-grimm', lot3], ['--lot4', lot4], ['--lot5', lot5], ['--lot6', lot6], ['--lot7', lot7], ['--lot8', lot8]]);
const grimmTopic = 'Cổ tích Grimm';
const remote = flags.includes('--remote');
const root = fileURLToPath(new URL('..', import.meta.url));
const migrations = new URL('../migrations/', import.meta.url);
const schema = readdirSync(migrations).filter(name => name.endsWith('.sql')).sort()
  .map(name => readFileSync(new URL(name, migrations), 'utf8')).join('\n');
const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));

function quote(value) {
  if (value === null) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${value.replaceAll("'", "''")}'`;
}

function validText(value, max, empty = false) {
  return typeof value === 'string' && (empty || Boolean(value.trim())) && value.length <= max && !value.includes('\0');
}

function validImage(value) {
  if (typeof value !== 'string') return false;
  if (/^\/story-art\/(?:lot[1-8]|scenes)\/[a-z0-9-]+\.webp$/.test(value)) {
    return existsSync(new URL(`../public${value}`, import.meta.url));
  }
  return imageUrl(value) === value;
}

function check(story) {
  const {id, title, author, topic, language, coverUrl, sourceUrl, permission, mode, pages, credits} = story;
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(id) || !validText(title, 250) || !validText(author, 200, true) || !validText(topic, 60)) throw new Error(`Tiêu đề, chủ đề hoặc mã truyện không hợp lệ: ${id}`);
  if (language !== 'vi' || !validText(permission, 2000)) throw new Error(`Thiếu ngôn ngữ hoặc thông tin nguồn: ${id}`);
  if (coverUrl !== null && !validImage(coverUrl)) throw new Error(`Bìa không hợp lệ hoặc chưa có tệp: ${id}`);
  if (!['pages', 'article'].includes(mode) || !Array.isArray(pages) || !pages.length || (mode === 'article' && pages.length !== 1)) throw new Error(`Cấu trúc trang không hợp lệ: ${id}`);

  if (credits && 'edition' in credits) {
    if (sourceUrl !== null && imageUrl(sourceUrl) !== sourceUrl) throw new Error(`URL nguồn không hợp lệ: ${id}`);
    for (const label of [credits.edition, credits.illustrator, credits.rights]) {
      if (!validText(label, 300)) throw new Error(`Thiếu ghi công hoặc thông tin quyền sử dụng: ${id}`);
    }
    if (credits.originalUrl !== null && imageUrl(credits.originalUrl) !== credits.originalUrl) throw new Error(`URL tư liệu không hợp lệ: ${id}`);
  } else {
    if (sourceUrl !== null && storyUrl(sourceUrl).href !== sourceUrl) throw new Error(`URL nguồn không hợp lệ: ${id}`);
  }

  if ((credits && !('edition' in credits)) || (sourceUrl && new URL(sourceUrl).hostname === storybooksIndex.hostname)) {
    if (!credits || !validText(credits.illustrator, 300) || !validText(credits.translator, 300) || !supportedLicense.test(credits.licenseUrl)) throw new Error(`Thiếu ghi công hoặc giấy phép: ${id}`);
    if (credits.originalUrl !== null && imageUrl(credits.originalUrl) !== credits.originalUrl) throw new Error(`URL bản gốc không hợp lệ: ${id}`);
  }

  let hasText = false;
  for (const blocks of pages) {
    if (!Array.isArray(blocks) || !blocks.length) throw new Error(`Có trang rỗng: ${id}`);
    for (const block of blocks) {
      if (!['text', 'heading', 'image'].includes(block.kind) || !validText(block.alt, 1000, true)) throw new Error(`Có đoạn không hợp lệ: ${id}`);
      if (block.kind === 'image') {
        if (!validImage(block.value)) throw new Error(`Tranh không hợp lệ hoặc chưa có tệp: ${id}`);
      } else {
        if (!validText(block.value, 30_000)) throw new Error(`Có đoạn chữ rỗng hoặc quá dài: ${id}`);
        hasText = true;
      }
    }
  }
  if (!hasText) throw new Error(`Không có chữ tập đọc: ${id}`);
}

function statements(story) {
  const {id, title, author, topic, coverUrl, sourceUrl, permission, mode, pages, credits} = story;
  const fields = 'id, title, author, topic, cover_url, source_url, permission, language, lesson, mode, page_count, credits, revision';
  const revision = createHash('sha256').update(JSON.stringify(story)).digest('hex');
  const whereChanged = `id = ${quote(id)} AND revision <> ${quote(revision)}`;
  const changed = `EXISTS (SELECT 1 FROM stories WHERE ${whereChanged})`;
  let creditJson = null;
  if (credits) creditJson = JSON.stringify(credits);
  const values = [id, title, author, topic, coverUrl, sourceUrl, permission, 'vi', null, mode, pages.length, creditJson];
  const output = [
    `INSERT INTO stories (${fields}) VALUES (${[...values, ''].map(quote).join(', ')}) ON CONFLICT (id) DO NOTHING;`,
    `DELETE FROM story_blocks WHERE story_id = ${quote(id)} AND ${changed};`,
  ];

  // Only replace the blocks of a changed story. The final header write marks that revision complete.
  pages.forEach((blocks, page) => blocks.forEach((block, position) => {
    const record = [id, page + 1, position, block.kind, block.value, block.alt];
    output.push(`INSERT INTO story_blocks (story_id, page, position, kind, value, alt) SELECT ${record.map(quote).join(', ')} WHERE ${changed};`);
  }));
  const updates = fields.split(', ').slice(1).map(field => `${field} = excluded.${field}`).join(', ');
  output.push(`INSERT INTO stories (${fields}) VALUES (${[...values, revision].map(quote).join(', ')}) ON CONFLICT (id) DO UPDATE SET ${updates} WHERE stories.revision <> excluded.revision;`);
  if (output.some(sql => Buffer.byteLength(sql) > 100_000)) throw new Error(`Một câu SQL vượt giới hạn D1: ${id}`);
  return output;
}

function comparable(value) {
  return value.toLocaleLowerCase('vi').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function checkLot(stories, flag) {
  const replaceGrimm = flag === '--replace-grimm';
  let groups = {'Truyện Việt Nam': 15, 'Ngụ ngôn Aesop': 15, 'Chuyện tử tế': 10};
  if (replaceGrimm) groups = {'Truyện Việt Nam': 10, 'Ngụ ngôn Aesop': 5, 'Chuyện tử tế': 5};
  if (flag === '--lot4' || flag === '--lot5') groups = {'Truyện Việt Nam': 20, 'Ngụ ngôn Aesop': 15, 'Chuyện tử tế': 15};
  if (flag === '--lot6') groups = {'Cổ tích thế giới': 9, 'Ngụ ngôn Aesop': 2, 'Chuyện tử tế': 1};
  if (flag === '--lot7') groups = {'Cổ tích thế giới': 25, 'Ngụ ngôn Aesop': 16, 'Ngụ ngôn dân gian': 6, 'Truyện Việt Nam': 2, 'Chuyện tử tế': 1};
  if (flag === '--lot8') groups = {'Cổ tích thế giới': 20, 'Ngụ ngôn Aesop': 25, 'Truyện Việt Nam': 5};
  const expected = Object.values(groups).reduce((total, count) => total + count, 0);
  if (stories.length !== expected) throw new Error(`Lô phải có đúng ${expected} truyện`);
  for (const [topic, count] of Object.entries(groups)) {
    if (stories.filter(story => story.topic === topic).length !== count) throw new Error(`Sai số truyện nhóm ${topic}`);
  }

  let existing = [];
  let removed = [];
  if (flag !== '--lot1') {
    // Read the live local catalog so earlier imports and any local edits participate in the check.
    const sql = `SELECT id, title, topic, source_url, COALESCE((
      SELECT group_concat(value, ' ') FROM (
        SELECT value FROM story_blocks WHERE story_id = stories.id AND kind <> 'image' ORDER BY page, position
      )
    ), '') AS body FROM stories`;
    const output = execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', '--local', '--json', '--command', sql], {
      cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
    });
    const [result] = JSON.parse(output);
    if (!result?.success) throw new Error('Chưa đọc được tủ truyện trong D1 local');
    const ids = new Set(stories.map(story => story.id));
    existing = result.results.filter(row => !ids.has(row.id));
    if (replaceGrimm) {
      removed = existing.filter(row => row.topic === grimmTopic);
      if (removed.some(row => !/^lot[12]-/.test(row.id)) || (removed.length !== 0 && removed.length !== 20)) {
        throw new Error('Dữ liệu Grimm trong D1 local không khớp phạm vi 20 truyện của hai lô cũ');
      }
      existing = existing.filter(row => row.topic !== grimmTopic);
    }
    console.log(`Đã đối chiếu tiêu đề, nội dung và nguồn với ${existing.length} truyện khác trong D1 local.`);
  }

  const titles = new Set(existing.map(row => comparable(row.title)));
  const bodies = new Set(existing.map(row => comparable(row.body)));
  const sources = new Set(existing.map(row => row.source_url).filter(Boolean));
  for (const story of stories) {
    const title = comparable(story.title);
    const body = comparable(story.pages.flat().filter(block => block.kind !== 'image').map(block => block.value).join(' '));
    if (titles.has(title) || bodies.has(body) || (story.sourceUrl && sources.has(story.sourceUrl))) {
      throw new Error(`Truyện trùng trong lô hoặc trong tủ: ${story.title}`);
    }
    titles.add(title);
    bodies.add(body);
    if (story.sourceUrl) sources.add(story.sourceUrl);
  }
  return removed;
}

function runWrangler(...args) {
  let target = ['--local'];
  if (remote) target = ['--remote', '--env', 'production'];
  execFileSync(process.execPath, [wrangler, 'd1', ...args, ...target], {cwd: root, stdio: 'inherit'});
}

function writeRemoteCatalog(groups) {
  // Keep each story together and stay below the Windows command-line limit.
  const maxChars = 16_000;
  const batches = [];
  let batch = '';
  for (const statements of groups) {
    const sql = statements.join('\n') + '\n';
    if (sql.length > maxChars) throw new Error('Một truyện vượt kích thước lô nhập D1 qua dòng lệnh');
    if (batch.length + sql.length > maxChars) {
      batches.push(batch);
      batch = '';
    }
    batch += sql;
  }
  if (batch) batches.push(batch);

  for (const [index, sql] of batches.entries()) {
    try {
      const result = execFileSync(process.execPath, [wrangler, 'd1', 'execute', 'DB', '--remote', '--env', 'production', '--json', '--command', sql], {
        cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
      });
      const replies = JSON.parse(result);
      if (!Array.isArray(replies) || !replies.length || replies.some(reply => !reply.success)) throw new Error('D1 trả về lỗi');
    } catch {
      throw new Error(`D1 từ xa dừng ở lô ${index + 1}/${batches.length}. Có thể chạy lại lệnh để tiếp tục.`);
    }
    if ((index + 1) % 10 === 0 || index + 1 === batches.length) {
      console.log(`Đã gửi ${index + 1}/${batches.length} lô truyện đến D1 từ xa.`);
    }
  }
}

function linkStatements(links) {
  if (!links.length) throw new Error('Danh mục trống. Chạy npm run crawl -- --links trước.');
  const values = links.map(({url, title, topic, source}) => {
    const canonical = storyUrl(url);
    if (canonical.href !== url || !validText(title, 250) || !validText(topic, 100)) throw new Error(`Liên kết nguồn không hợp lệ: ${url}`);
    if (!['truyenthieunhi', 'readkidz'].includes(source) || (source === 'readkidz') !== (canonical.hostname === 'www.readkidz.com')) throw new Error(`Nguồn không khớp URL: ${url}`);
    return `(${[url, title, topic, source].map(quote).join(', ')})`;
  });
  const result = ['DELETE FROM source_links;'];
  for (let offset = 0; offset < values.length; offset += 32) {
    const sql = `INSERT INTO source_links (url, title, topic, source) VALUES ${values.slice(offset, offset + 32).join(', ')};`;
    if (Buffer.byteLength(sql) > 100_000) throw new Error('Lô liên kết vượt giới hạn câu SQL của D1');
    result.push(sql);
  }
  return result;
}

function migrate() {
  const includeLinks = flags.includes('--links');
  const catalog = flags.includes('--catalog');
  const expanded = flags.includes('--expanded');
  const lotFlag = flags.find(flag => lots.has(flag));
  if (flags.some(flag => !['--remote', '--sample', '--links', '--catalog', '--expanded'].includes(flag) && !lots.has(flag))) {
    throw new Error(`Dùng: npm run migrate -- [--sample | --links | --catalog | --expanded | ${[...lots.keys()].join(' | ')}]`);
  }
  if (lotFlag && flags.length !== 1) throw new Error('Mỗi lô được nhập riêng vào D1 local');
  if (expanded && flags.length !== 1) throw new Error('Dùng --expanded để nhập riêng truyện đã mở rộng vào D1 local');
  if (catalog && flags.some(flag => !['--catalog', '--remote'].includes(flag))) throw new Error('Dùng --catalog để nhập trọn tủ truyện đã biên soạn');
  if (remote && includeLinks) throw new Error('Danh mục đọc ở nguồn chỉ sử dụng trên localhost');
  if (remote) {
    const production = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8').split('[env.production]')[1];
    if (!production || production.includes('00000000-0000-0000-0000-000000000000')) {
      throw new Error('Cần cấu hình ID D1 riêng của songanh-truyen trong môi trường production');
    }
  }

  const local = drafts();
  const stories = [];
  let links = [];
  try {
    const curated = [...samples, ...[...lots.values()].flat()];
    if (includeLinks) links = local.prepare('SELECT url, title, topic, source FROM source_links ORDER BY url').all();
    else if (catalog) stories.push(...curated.map(expand));
    else if (expanded) stories.push(...expandedStories(curated));
    else if (lotFlag) stories.push(...lots.get(lotFlag).map(expand));
    else for (const row of local.prepare('SELECT data FROM drafts WHERE approved = 1 ORDER BY id').all()) stories.push(JSON.parse(row.data));
  } finally {
    local.close();
  }
  if (flags.includes('--sample')) stories.push(...samples.map(expand));
  if (!includeLinks && !stories.length) throw new Error('Chưa có bản nháp đã duyệt. Chạy với --sample để nhập truyện tự soạn.');
  if (new Set(stories.map(story => story.id)).size !== stories.length) throw new Error('Mã truyện bị trùng');
  stories.forEach(check);
  let removed = [];
  if (lotFlag) removed = checkLot(stories, lotFlag);
  const groups = stories.map(statements);
  const writes = groups.flat();
  if (includeLinks) writes.push(...linkStatements(links));
  if (removed.length) {
    // Publish the replacements first, then remove only the Grimm rows checked in local D1.
    const ids = removed.map(row => quote(row.id)).join(', ');
    writes.push(`DELETE FROM stories WHERE topic = ${quote(grimmTopic)} AND id IN (${ids});`);
  }
  const sql = writes.join('\n');

  // Check the same SQL on scratch SQLite before applying the schema or writing to D1.
  const scratch = new DatabaseSync(':memory:');
  let bytes;
  let blocks;
  try {
    scratch.exec(`PRAGMA foreign_keys=ON;\n${schema}\n${sql}`);
    bytes = scratch.prepare('PRAGMA page_count').get().page_count * scratch.prepare('PRAGMA page_size').get().page_size;
    blocks = scratch.prepare('SELECT COUNT(*) AS total FROM story_blocks').get().total;
  } finally {
    scratch.close();
  }
  if (bytes > 500_000_000) throw new Error('Lô truyện vượt 500 MB của D1 Free');
  console.log(`Đã kiểm ${stories.length} truyện · ${blocks} đoạn · ${links.length} liên kết · ${bytes.toLocaleString('vi-VN')} byte SQLite cho lô này.`);

  runWrangler('migrations', 'apply', 'DB');
  if (remote && catalog) {
    writeRemoteCatalog(groups);
  } else {
    const path = fileURLToPath(new URL(`import-${randomUUID()}.sql`, localDir));
    writeFileSync(path, sql, {flag: 'wx'});
    try {
      runWrangler('execute', 'DB', '--file', path, '--yes');
    } finally {
      unlinkSync(path);
    }
  }
  if (includeLinks) console.log(`Đã migrate ${links.length} liên kết vào D1 local.`);
  else console.log(`Đã migrate ${stories.length} truyện.`);
  if (removed.length) console.log(`Đã gỡ ${removed.length} truyện Grimm khỏi D1 local.`);
}

try {
  migrate();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
