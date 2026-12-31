import {body, HttpError, int, str} from '../../admin/worker/http';
import {type CatalogQuery, type StoryCard, type StoryCatalog} from '../src/types';

export const cardFields = 'id, title, author, topic, cover_url, mode, page_count';
const pageSize = 24;
const storyId = /^[a-z0-9][a-z0-9-]{0,119}$/;
const selectionRows = '(SELECT key AS position, value AS story_id FROM json_each(?))';

function readIds(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max ||
      value.some(id => typeof id !== 'string' || !storyId.test(id))) {
    throw new HttpError(400, 'Danh sách truyện không hợp lệ.');
  }
  return [...new Set<string>(value)];
}

function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export async function readCatalog(request: Request, db: D1Database): Promise<StoryCatalog> {
  const input = await body<Partial<CatalogQuery> | null>(request, 1_000_000);
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new HttpError(400, 'Bộ lọc không hợp lệ.');
  const pageNumber = int(input.page ?? 1, 'Trang', 1, 100_000);
  const search = normalize(str(input.search, 120, 'Từ khóa'));
  const topic = str(input.topic, 60, 'Nhóm truyện');
  const selection = input.selection ?? 'all';
  if (!['all', 'include', 'exclude'].includes(selection) ||
      (input.history !== undefined && typeof input.history !== 'boolean') ||
      (input.history && selection !== 'include')) {
    throw new HttpError(400, 'Bộ lọc lịch sử không hợp lệ.');
  }
  const ids = readIds(input.ids ?? [], 8_000);
  const resumeIds = readIds(input.resume ?? [], 20);

  const terms: string[] = [];
  const values: (number | string)[] = [];
  let from = 'FROM stories';
  let order = 'ORDER BY title, id';
  if (selection === 'include') {
    from += ` JOIN ${selectionRows} AS selected ON selected.story_id = stories.id`;
    values.push(JSON.stringify(ids));
    if (input.history) order = 'ORDER BY selected.position';
  }
  if (selection === 'exclude' && ids.length) {
    terms.push('id NOT IN (SELECT value FROM json_each(?))');
    values.push(JSON.stringify(ids));
  }
  if (topic) {
    terms.push('topic = ?');
    values.push(topic);
  }
  if (terms.length) from += ' WHERE ' + terms.join(' AND ');

  let resultSql = `SELECT COUNT(*) AS total ${from}`;
  if (search) resultSql = `SELECT id, title, author, topic ${from} ${order}`;
  const [summary, topics, recent] = await db.batch<Record<string, unknown>>([
    db.prepare(resultSql).bind(...values),
    db.prepare('SELECT DISTINCT topic FROM stories'),
    db.prepare(`SELECT id, title FROM stories JOIN ${selectionRows} AS recent
      ON recent.story_id = stories.id ORDER BY recent.position LIMIT 1`).bind(JSON.stringify(resumeIds)),
  ]);

  let matching: string[] | undefined;
  let total = Number(summary.results[0]?.total ?? 0);
  if (search) {
    // D1's built-in case folding does not cover Vietnamese accents.
    const words = search.split(' ');
    matching = (summary.results as Pick<StoryCard, 'id' | 'title' | 'author' | 'topic'>[]).filter(story => {
      const label = normalize(`${story.title} ${story.author} ${story.topic}`);
      return words.every(word => label.includes(word));
    }).map(story => story.id);
    total = matching.length;
  }

  const page = Math.min(pageNumber, Math.max(1, Math.ceil(total / pageSize)));
  const offset = (page - 1) * pageSize;
  let stories: StoryCard[] = [];
  if (total) {
    let query = db.prepare(`SELECT ${cardFields} ${from} ${order} LIMIT ? OFFSET ?`).bind(...values, pageSize, offset);
    if (matching) {
      query = db.prepare(`SELECT ${cardFields} FROM stories JOIN ${selectionRows} AS matched
        ON matched.story_id = stories.id ORDER BY matched.position`).bind(JSON.stringify(matching.slice(offset, offset + pageSize)));
    }
    stories = (await query.all<StoryCard>()).results;
  }
  return {
    stories,
    topics: topics.results.map(row => String(row.topic)).sort((a, b) => a.localeCompare(b, 'vi')),
    total,
    page,
    pageSize,
    resume: (recent.results[0] as StoryCatalog['resume']) ?? null,
  };
}
