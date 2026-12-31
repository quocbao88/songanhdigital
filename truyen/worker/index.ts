import {HttpError, json as responseJson} from '../../admin/worker/http';
import {isLocal, type Block, type SourceLink, type Story, type StoryCard} from '../src/types';
import {cardFields, readCatalog} from './catalog';

type Env = {DB: D1Database; LOCAL_MODE?: string};
const json = (value: unknown, status = 200) => responseJson(value, status, {'X-Content-Type-Options': 'nosniff'});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const local = env.LOCAL_MODE === '1' && isLocal(url.hostname);
    const catalog = path === '/api/stories';
    const page = path === '/api/story-catalog';
    const links = path === '/api/source-links' && local;
    const id = /^\/api\/stories\/([a-z0-9][a-z0-9-]{0,119})$/.exec(path)?.[1];

    try {
      if (url.search) throw new HttpError(400, 'Địa chỉ không hợp lệ.');
      if (!catalog && !page && !links && !id) throw new HttpError(404, 'Không tìm thấy.');
      if (page) {
        if (method !== 'POST') throw new HttpError(405, 'Chỉ hỗ trợ POST.');
        const origin = request.headers.get('Origin');
        if (origin && origin !== url.origin) throw new HttpError(403, 'Nguồn yêu cầu không hợp lệ.');
      } else if (method !== 'GET') {
        throw new HttpError(405, 'Chỉ hỗ trợ GET.');
      }
      if (links) {
        const {results} = await env.DB.prepare('SELECT url, title, topic, source FROM source_links ORDER BY title, url').all<SourceLink>();
        return json(results);
      }
      if (page) return json(await readCatalog(request, env.DB));
      if (catalog) {
        const {results} = await env.DB.prepare(`SELECT ${cardFields} FROM stories ORDER BY title, id`).all<StoryCard>();
        return json(results);
      }

      // Keep the two story queries on the same published revision.
      const [headers, body] = await env.DB.batch<unknown>([
        env.DB.prepare(`SELECT ${cardFields}, source_url, credits FROM stories WHERE id = ?`).bind(id),
        env.DB.prepare('SELECT page, position, kind, value, alt FROM story_blocks WHERE story_id = ? ORDER BY page, position').bind(id),
      ]);
      const header = headers.results[0] as (Omit<Story, 'blocks' | 'credits'> & {credits: string | null}) | undefined;
      if (!header) throw new HttpError(404, 'Không tìm thấy.');
      const {credits, ...story} = header;
      return json({...story, credits: credits && JSON.parse(credits), blocks: body.results as Block[]});
    } catch (error) {
      if (error instanceof HttpError) return json({error: error.message}, error.status);
      console.error(error);
      return json({error: 'Tủ truyện chưa mở được. Con thử lại nhé.'}, 503);
    }
  },
} satisfies ExportedHandler<Env>;
