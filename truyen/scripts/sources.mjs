import {parse, parseFragment} from 'parse5';

const viAccents = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/iu;
const wordpressPath = /^\/\d{4}\/\d{2}\/[a-z0-9_-]+\.html$/;
const readkidzPath = /^\/vi\/storybooks\/[a-z0-9-]+\/?$/;
export const storybooksIndex = new URL('https://storybookscanada.ca/stories/vi/');
export const supportedLicense = /^https:\/\/creativecommons\.org\/licenses\/by(?:-nc)?\/[34]\.0\/$/;

export function storyUrl(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error('URL truyện không hợp lệ'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Chỉ nhận URL HTTPS của nguồn');
  url.search = '';
  url.hash = '';
  if (url.hostname === 'truyenthieunhi.vn' && wordpressPath.test(url.pathname)) return url;
  if (url.hostname === 'www.readkidz.com' && readkidzPath.test(url.pathname)) {
    url.pathname = url.pathname.replace(/\/$/, '');
    return url;
  }
  if (url.hostname === storybooksIndex.hostname && /^\/stories\/vi\/\d{4}\/?$/.test(url.pathname)) {
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url;
  }
  throw new Error('URL phải là trang truyện tiếng Việt của một nguồn được hỗ trợ');
}

export function imageUrl(value, base) {
  if (typeof value !== 'string' || !value.trim() || value.length > 2000) return null;
  try {
    const url = new URL(value, base);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port) return url.href;
  } catch { /* Ignore malformed image attributes. */ }
  return null;
}

export function listedStories(html, base) {
  const links = new Set();
  for (const node of elements(parse(html))) {
    if (node.tagName !== 'a') continue;
    try { links.add(storyUrl(new URL(attr(node, 'href'), base)).href); } catch { /* Ignore navigation to other content. */ }
  }
  return links;
}

function attr(node, key) {
  return node?.attrs?.find(attribute => attribute.name === key)?.value ?? '';
}

function hasClass(node, name) {
  return attr(node, 'class').split(/\s+/).includes(name);
}

function* elements(node) {
  if (!node) return;
  yield node;
  for (const child of node.childNodes ?? []) yield* elements(child);
}

function find(node, predicate) {
  for (const child of elements(node)) if (predicate(child)) return child;
}

function byClass(node, name) {
  return find(node, child => hasClass(child, name));
}

function clean(value) {
  return value.normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ' ').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim();
}

const omit = new Set(['script', 'style', 'noscript', 'iframe', 'button', 'video', 'audio', 'form', 'template', 'svg']);
const boundaries = new Set(['p', 'div', 'section', 'figure', 'figcaption', 'li', 'blockquote', 'ul', 'ol', 'hr']);

function text(node) {
  if (!node || omit.has(node.tagName)) return '';
  if (node.nodeName === '#text') return node.value;
  if (node.tagName === 'br') return '\n';
  return (node.childNodes ?? []).map(text).join('');
}

export function plainTitle(html) {
  return clean(text(parseFragment(html)));
}

export function readkidzLinks(html, base) {
  const doc = parse(html);
  const lang = attr(find(doc, node => node.tagName === 'html'), 'lang');
  if (!/^vi(?:-|$)/i.test(lang)) throw new Error('Danh mục ReadKidz không có ngôn ngữ tiếng Việt');
  const links = new Map();
  for (const node of elements(doc)) {
    if (node.tagName !== 'a') continue;
    const href = attr(node, 'href');
    const title = clean(text(find(node, child => child.tagName === 'strong')));
    if (!href || !title) continue;
    try {
      const url = storyUrl(new URL(href, base));
      if (url.hostname === base.hostname) links.set(url.href, {url: url.href, title, topic: 'Sách tranh', source: 'readkidz'});
    } catch { /* Ignore menu links and other landing pages. */ }
  }
  return [...links.values()];
}

function image(node, url) {
  for (const key of ['data-src', 'data-lazy-src', 'data-original', 'src']) {
    const value = imageUrl(attr(node, key), url);
    if (value) return value;
  }
  return null;
}

function blocks(root, url) {
  const output = [];
  let buffer = '';

  function flush() {
    const value = clean(buffer);
    if (value) output.push({kind: 'text', value, alt: ''});
    buffer = '';
  }

  function visit(node) {
    if (omit.has(node.tagName) || hasClass(node, 'rk-sb-page-num')) return;
    if (node.nodeName === '#text') { buffer += node.value; return; }
    if (node.tagName === 'br') { buffer += '\n'; return; }
    if (node.tagName === 'img') {
      flush();
      const value = image(node, url);
      if (value) output.push({kind: 'image', value, alt: clean(attr(node, 'alt'))});
      return;
    }
    if (/^h[1-6]$/.test(node.tagName ?? '')) {
      flush();
      const value = clean(text(node));
      if (value) output.push({kind: 'heading', value, alt: ''});
      return;
    }
    const boundary = boundaries.has(node.tagName);
    if (boundary) flush();
    for (const child of node.childNodes ?? []) visit(child);
    if (boundary) flush();
  }

  visit(root);
  flush();
  return output;
}

function wordpress(doc, url) {
  const header = byClass(doc, 'blog-single-head');
  const excerpt = header?.parentNode;
  const wrapper = excerpt?.childNodes?.find(node => hasClass(node, 'clearfix'));
  const body = wrapper ?? byClass(doc, 'entry-content') ?? byClass(doc, 'post-content');
  if (!body) throw new Error('Không nhận ra nội dung bài WordPress');
  const title = clean(text(find(header ?? doc, node => node.tagName === 'h1' || node.tagName === 'h2')));
  const tags = clean(text(byClass(doc, 'single-topic')));
  if (/tiếng anh|song ngữ|english (story|for kids)/iu.test(`${title} ${tags}`)) throw new Error('Bài tiếng Anh hoặc song ngữ');
  return {title, author: clean(text(byClass(header, 'author'))), mode: 'article', pages: [blocks(body, url)]};
}

function readkidz(doc, url) {
  const html = find(doc, node => node.tagName === 'html');
  if (!/^vi(?:-|$)/i.test(attr(html, 'lang'))) throw new Error('Trang ReadKidz thiếu ngôn ngữ tiếng Việt');
  const root = byClass(doc, 'rk-sb-detail');
  const body = byClass(root, 'rk-sb-story');
  if (!body) throw new Error('Không nhận ra phần sách ReadKidz');
  const pages = [];
  for (const node of elements(body)) if (hasClass(node, 'rk-sb-page')) pages.push(blocks(node, url));
  const title = clean(text(find(root, node => node.tagName === 'h1')));
  return {title, author: '', mode: 'pages', pages};
}

function storybooks(doc, url) {
  const colophon = find(doc, node => attr(node, 'id') === 'colophon');
  const cover = find(doc, node => attr(node, 'id') === 'text01');
  const credits = new Map();
  for (const node of elements(colophon)) {
    if (node.tagName !== 'h5') continue;
    const [label, ...value] = clean(text(node)).split(':');
    credits.set(label, {node, value: value.join(':').trim()});
  }
  const author = credits.get('Written by')?.value;
  const illustrator = credits.get('Illustrated by')?.value;
  const translator = credits.get('Translated by')?.value;
  const language = credits.get('Language')?.value;
  const level = /^Level ([1-5])$/.exec(credits.get('Level')?.value ?? '')?.[1];
  const license = find(colophon, node => node.tagName === 'a' && supportedLicense.test(attr(node, 'href')));
  const licenseUrl = attr(license, 'href');
  if (!licenseUrl) throw new Error('Không có giấy phép CC BY hoặc CC BY-NC 3.0/4.0 trên trang truyện');
  if (language !== 'Vietnamese' || !author || !illustrator || !translator || !level) throw new Error('Thiếu thông tin tiếng Việt hoặc ghi công');

  const original = find(credits.get('Source')?.node, node => node.tagName === 'a');
  const originalUrl = imageUrl(attr(original, 'href'), url);
  const storyId = url.pathname.split('/')[3];
  const imagePrefix = `${url.origin}/images/${storyId}/`;
  const pages = [];
  for (const node of elements(doc)) {
    const id = attr(node, 'id');
    if (!/^text\d{2,}$/.test(id) || id === 'text01') continue;
    const vietnamese = byClass(node, 'def');
    const picture = find(node, item => item.tagName === 'img' && image(item, url)?.startsWith(imagePrefix));
    const value = image(picture, url);
    if (!vietnamese || !value) throw new Error(`Trang ${id} thiếu chữ tiếng Việt hoặc tranh`);
    const paragraphs = blocks(vietnamese, url).filter(block => block.kind !== 'image');
    if (!paragraphs.length) throw new Error(`Trang ${id} rỗng`);
    pages.push([
      {kind: 'image', value, alt: clean(attr(picture, 'alt'))},
      ...paragraphs.map(block => ({...block, kind: 'text'})),
    ]);
  }

  const picture = find(cover, item => item.tagName === 'img' && image(item, url)?.startsWith(imagePrefix));
  const title = clean(text(byClass(find(cover, node => node.tagName === 'h1'), 'def')));
  return {
    title, author, mode: 'pages', pages, coverUrl: image(picture, url), topic: `Sách tranh · Cấp ${level}`,
    credits: {illustrator, translator, licenseUrl, originalUrl},
  };
}

export function extractStory(html, input) {
  const url = storyUrl(input);
  const doc = parse(html);
  let story;
  if (url.hostname === 'www.readkidz.com') story = readkidz(doc, url);
  else if (url.hostname === storybooksIndex.hostname) story = storybooks(doc, url);
  else story = wordpress(doc, url);
  const content = story.pages.flat().filter(block => block.kind !== 'image').map(block => block.value).join(' ');
  if (!story.title || story.pages.length === 0 || story.pages.some(page => page.length === 0) || !viAccents.test(content)) {
    throw new Error('Không tìm được nội dung truyện tiếng Việt đầy đủ');
  }
  const cover = find(doc, node => node.tagName === 'meta' && attr(node, 'property') === 'og:image');
  const coverUrl = story.coverUrl ?? imageUrl(attr(cover, 'content'), url) ?? story.pages.flat().find(block => block.kind === 'image')?.value ?? null;
  return {...story, coverUrl, sourceUrl: url.href};
}
