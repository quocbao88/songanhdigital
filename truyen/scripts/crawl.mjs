import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import robotsParser from 'robots-parser';
import {drafts, localDir} from './drafts.mjs';
import {extractStory, listedStories, plainTitle, readkidzLinks, storybooksIndex, storyUrl} from './sources.mjs';

const agent = 'SongAnhStoryImport/1.0';
const robots = new Map();
const lastRequest = new Map();
const maxHtml = 8 * 1024 * 1024;
const sitemaps = [
  new URL('https://truyenthieunhi.vn/wp-sitemap.xml'),
  new URL('https://www.readkidz.com/sitemap.xml'),
];
const listings = [new URL('https://truyenthieunhi.vn/'), new URL('https://www.readkidz.com/vi/storybooks')];
const wpApi = new URL('/wp-json/wp/v2/', listings[0]);
const storyCategories = new Set([
  'truyen-co-tich', 'truyen-cho-thieu-nhi', 'truyen-dan-gian', 'truyen-ngu-ngon',
  'truyen-tranh', 'truyen-tranh-co-tich-the-gioi', 'truyen-tranh-co-tich-viet-nam',
]);
const excludedCategories = new Set(['tieng-anh', 'truyen-ngu-ngon-song-ngu', 'gioi-thieu-sach-truyen', 'truyen-cuoi']);
const nonVietnamese = /tiếng anh|song ngữ|english (story|for kids)/iu;

async function get(url, pause = 1000) {
  const wait = pause - (Date.now() - (lastRequest.get(url.origin) ?? 0));
  if (wait > 0) await delay(wait);
  lastRequest.set(url.origin, Date.now());
  const response = await fetch(url, {headers: {'User-Agent': agent}, redirect: 'manual', signal: AbortSignal.timeout(20_000)});
  if (!response.ok) {
    await response.body?.cancel();
    if (url.pathname === '/robots.txt' && response.status === 404) return {body: '', headers: response.headers};
    throw new Error(`HTTP ${response.status} từ ${url.href}`);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > maxHtml) throw new Error(`Trang vượt 8 MiB: ${url.href}`);
    chunks.push(chunk);
  }
  return {body: Buffer.concat(chunks).toString('utf8'), headers: response.headers};
}

async function getAllowed(url) {
  if (!robots.has(url.origin)) {
    const robotsUrl = new URL('/robots.txt', url);
    robots.set(url.origin, robotsParser(robotsUrl.href, (await get(robotsUrl)).body));
  }
  const rules = robots.get(url.origin);
  if (rules.isAllowed(url.href, agent) !== true) throw new Error(`robots.txt không cho lấy ${url.href}`);
  return get(url, Math.max(1000, (rules.getCrawlDelay(agent) ?? 0) * 1000));
}

function locations(xml) {
  return Array.from(xml.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi), match => match[1].trim().replaceAll('&amp;', '&'));
}

async function catalog() {
  mkdirSync(localDir, {recursive: true});
  const urls = new Set();
  for (const sitemap of sitemaps) {
    let candidates = locations((await getAllowed(sitemap)).body);
    if (sitemap.hostname === 'truyenthieunhi.vn') {
      const postSitemaps = candidates.filter(link => /^https:\/\/truyenthieunhi\.vn\/wp-sitemap-posts-post-\d+\.xml$/.test(link));
      if (!postSitemaps.length) throw new Error('Không tìm thấy sitemap bài viết');
      candidates = [];
      for (const link of postSitemaps) candidates.push(...locations((await getAllowed(new URL(link))).body));
    }
    for (const link of candidates) {
      try { urls.add(storyUrl(link).href); } catch { /* Sitemap also includes non-story URLs. */ }
    }
  }
  for (const listing of listings) {
    for (const link of listedStories((await getAllowed(listing)).body, listing)) urls.add(link);
  }
  writeFileSync(new URL('catalog.json', localDir), JSON.stringify([...urls].sort(), null, 2));
  console.log(`${urls.size} URL ứng viên trong .local/catalog.json; cần chọn truyện và kiểm quyền trước khi lấy nội dung.`);
}

async function wpMetadata(path, fields) {
  const url = new URL(path, wpApi);
  url.searchParams.set('per_page', '100');
  url.searchParams.set('_fields', fields);
  const records = [];

  let pages = 1;
  for (let page = 1; page <= pages; page++) {
    url.searchParams.set('page', String(page));
    const {body, headers} = await getAllowed(url);
    const data = JSON.parse(body);
    if (!Array.isArray(data)) throw new Error(`WordPress không trả danh mục hợp lệ: ${url.href}`);
    if (page === 1) {
      pages = Number(headers.get('x-wp-totalpages'));
      if (!Number.isSafeInteger(pages) || pages < 1 || pages > 100) throw new Error('Số trang danh mục WordPress không hợp lệ');
    }
    records.push(...data);
  }
  return records;
}

async function wordpressLinks() {
  const categories = new Map((await wpMetadata('categories', 'id,name,slug,parent')).map(row => [row.id, row]));
  const posts = await wpMetadata('posts', 'link,title,categories');
  const links = [];
  for (const post of posts) {
    const groups = post.categories.map(id => categories.get(id)).filter(Boolean);
    if (groups.some(group => excludedCategories.has(group.slug) || excludedCategories.has(categories.get(group.parent)?.slug))) continue;
    const eligible = groups.filter(group => storyCategories.has(group.slug) || storyCategories.has(categories.get(group.parent)?.slug));
    const topic = eligible.find(group => group.parent) ?? eligible[0];
    if (!topic) continue;
    const title = plainTitle(post.title.rendered);
    if (!title || nonVietnamese.test(title)) continue;
    let url;
    try { url = storyUrl(post.link); } catch { continue; }
    if (url.hostname === wpApi.hostname) links.push({url: url.href, title, topic: plainTitle(topic.name), source: 'truyenthieunhi'});
  }
  return links;
}

async function crawlLinks() {
  const wordpress = await wordpressLinks();
  const readkidz = readkidzLinks((await getAllowed(listings[1])).body, listings[1]);
  if (!wordpress.length || !readkidz.length) throw new Error('Danh mục thiếu một nguồn, giữ bản đang có');
  const links = new Map([...wordpress, ...readkidz].map(link => [link.url, link]));

  // Replace the local snapshot only after both sources returned successfully.
  const db = drafts();
  try {
    db.exec('BEGIN IMMEDIATE; DELETE FROM source_links');
    const insert = db.prepare('INSERT INTO source_links (url, title, topic, source) VALUES (?, ?, ?, ?)');
    for (const link of links.values()) insert.run(link.url, link.title, link.topic, link.source);
    db.exec('COMMIT');
  } finally {
    db.close();
  }
  console.log(`Đã lưu danh mục vào SQLite local: ${wordpress.length} Truyện Thiếu Nhi, ${readkidz.length} ReadKidz, ${links.size} URL duy nhất.`);
}

function readManifest(path) {
  const input = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(input) || input.length === 0) throw new Error('Danh sách nguồn phải là mảng JSON có ít nhất một truyện');
  const seen = new Set();
  return input.map(item => {
    const url = storyUrl(item?.url);
    if (seen.has(url.href)) throw new Error(`URL trùng: ${url.href}`);
    seen.add(url.href);
    if (typeof item.permission !== 'string' || !item.permission.trim() || item.permission.length > 2000) throw new Error(`Cần ghi căn cứ sử dụng chữ và nhúng ảnh: ${url.href}`);
    if (typeof item.topic !== 'string' || !item.topic.trim() || item.topic.length > 60) throw new Error(`Cần ghi chủ đề tiếng Việt: ${url.href}`);
    return {url, permission: item.permission.trim(), topic: item.topic.trim().normalize('NFC')};
  });
}

async function crawl(path) {
  const input = readManifest(path);
  const db = drafts();
  const put = db.prepare(`INSERT INTO drafts (id, source_url, data) VALUES (?, ?, ?)
    ON CONFLICT (source_url) DO UPDATE SET data = excluded.data, approved = 0 WHERE drafts.data <> excluded.data`);
  try {
    for (const {url, permission, topic} of input) {
      const story = extractStory((await getAllowed(url)).body, url.href);
      const id = `nguon-${createHash('sha256').update(url.href).digest('hex').slice(0, 24)}`;
      const saved = put.run(id, url.href, JSON.stringify({...story, id, topic, permission, language: 'vi'}));
      if (saved.changes) console.log(`${id} · ${story.title} · cần duyệt`);
      else console.log(`${id} · ${story.title} · bản nháp đã có`);
    }
  } finally {
    db.close();
  }
}

async function crawlStorybooks() {
  const listing = await getAllowed(storybooksIndex);
  const urls = [...listedStories(listing.body, storybooksIndex)].filter(link => new URL(link).hostname === storybooksIndex.hostname);
  if (!urls.length) throw new Error('Danh mục Storybooks Canada tiếng Việt trống');

  const stories = [];
  for (const link of urls) {
    const url = new URL(link);
    const {body} = await getAllowed(url);
    try {
      const story = extractStory(body, link);
      const id = `storybooks-${url.pathname.split('/')[3]}`;
      const permission = `${story.credits.licenseUrl} · ${story.sourceUrl}`;
      stories.push({...story, id, permission, language: 'vi'});
    } catch (error) {
      console.warn(`Bỏ qua ${link}: ${error.message}`);
    }
  }
  if (!stories.length) throw new Error('Không có truyện tiếng Việt đủ nội dung và giấy phép');

  const db = drafts();
  try {
    db.exec('BEGIN IMMEDIATE');
    const put = db.prepare(`INSERT INTO drafts (id, source_url, data, approved) VALUES (?, ?, ?, 1)
      ON CONFLICT (source_url) DO UPDATE SET data = excluded.data, approved = 1
      WHERE drafts.data <> excluded.data OR drafts.approved <> 1`);
    for (const story of stories) put.run(story.id, story.sourceUrl, JSON.stringify(story));
    db.exec('COMMIT');
  } finally {
    db.close();
  }
  console.log(`Đã kiểm giấy phép và lưu ${stories.length}/${urls.length} truyện Storybooks Canada vào SQLite local.`);
}

const [path, ...extra] = process.argv.slice(2);
try {
  if (!path || extra.length) throw new Error('Dùng: npm run crawl -- --catalog, --links, --storybooks hoặc .local/sources.json');
  if (path === '--catalog') await catalog();
  else if (path === '--links') await crawlLinks();
  else if (path === '--storybooks') await crawlStorybooks();
  else await crawl(path);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
