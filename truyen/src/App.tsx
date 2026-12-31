import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {isLocal, type Block, type CatalogQuery, type SourceLink, type Story, type StoryCard, type StoryCatalog} from './types';

const progressKey = 'songanh-truyen:progress:';
const recentKey = 'songanh-truyen:recent';
const sizeKey = 'songanh-truyen:size';
const readerThemeKey = 'songanh-truyen:reader-theme';
const activityKey = 'songanh-truyen:activity:';

const readingLabels = {unread: 'Chưa đọc', reading: 'Đang đọc', finished: 'Đã đọc'};
type ReadingState = keyof typeof readingLabels;
type Activity = {lastRead: number; finished: boolean};
function load(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function readingPrefix() {
  const previous = new Set<string>();
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const match = /^(user:\d+:)songanh-truyen:(?:recent$|activity:|progress:|reader-theme$)/.exec(localStorage.key(index) ?? '');
      if (match) previous.add(match[1]);
    }
  } catch { /* Reading still works when storage is blocked. */ }
  // Reuse a sole former profile without combining histories on shared browsers.
  if (previous.size === 1) return [...previous][0];
  return '';
}

const deviceReadingPrefix = readingPrefix();

function save(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Reading still works when storage is blocked. */ }
}

function activity(id: string, prefix: string): Activity | null {
  const saved = load(prefix + activityKey + id);
  if (saved) {
    try {
      const entry = JSON.parse(saved) as Partial<Activity> | null;
      if (entry && typeof entry.lastRead === 'number' && Number.isFinite(entry.lastRead) &&
          entry.lastRead >= 0 && entry.lastRead <= 8.64e15 && typeof entry.finished === 'boolean') {
        return {lastRead: entry.lastRead, finished: entry.finished};
      }
    } catch { /* Keep any older position marker when an entry cannot be read. */ }
  }
  const position = load(prefix + progressKey + id);
  if (id === load(prefix + recentKey) || (position && /^\d+(?::\d+)?$/.test(position))) return {lastRead: 0, finished: false};
  return null;
}

function rememberReading(id: string, prefix: string, finished = activity(id, prefix)?.finished ?? false) {
  const recent = load(prefix + recentKey);
  if (recent && recent !== id && !load(prefix + activityKey + recent)) {
    save(prefix + activityKey + recent, JSON.stringify({lastRead: 0, finished: false}));
  }
  save(prefix + activityKey + id, JSON.stringify({lastRead: Date.now(), finished}));
  save(prefix + recentKey, id);
}

function readingState(entry: Activity | null): ReadingState {
  if (entry?.finished) return 'finished';
  if (entry) return 'reading';
  return 'unread';
}

function number(key: string, min: number, max: number) {
  return Math.min(max, Math.max(min, Number(load(key)) || min));
}

function useApi<T>(path: string, body?: string) {
  const [result, setResult] = useState<{key: string; data?: T; error?: string}>();
  const [attempt, setAttempt] = useState(0);
  const key = `${path}\n${body ?? ''}`;

  useEffect(() => {
    const request = new AbortController();
    const options: RequestInit = {signal: request.signal};
    if (body !== undefined) {
      options.method = 'POST';
      options.headers = {'Content-Type': 'application/json'};
      options.body = body;
    }
    fetch(path, options).then(async response => {
      if (response.status === 404) throw new Error('Truyện này không còn trong tủ.');
      if (!response.ok) throw new Error('Chưa mở được tủ truyện.');
      const data = await response.json() as T;
      if (!request.signal.aborted) setResult({key, data});
    }).catch((problem: unknown) => {
      if (request.signal.aborted) return;
      let error = 'Chưa mở được tủ truyện. Con thử lại nhé.';
      if (problem instanceof Error && !(problem instanceof TypeError)) error = problem.message;
      setResult({key, error});
    });
    return () => request.abort();
  }, [path, key, body, attempt]);

  function retry() {
    setResult(undefined);
    setAttempt(value => value + 1);
  }

  if (result?.key === key) return {data: result.data, error: result.error ?? '', retry};
  return {data: undefined, error: '', retry};
}

function Status({error, retry}: {error: string; retry: () => void}) {
  if (error) return <div className="status" role="alert"><p>{error}</p><button onClick={retry}>Thử lại</button></div>;
  return <p className="status" role="status">Đang mở tủ truyện…</p>;
}

export function OfflineNotice() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    function update() { setOnline(navigator.onLine); }
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  if (online) return null;
  return <p className="offline-notice" role="status">Chưa có kết nối mạng. Kết nối lại để mở truyện.</p>;
}

function Picture({url, alt, cover = false}: {url: string; alt: string; cover?: boolean}) {
  const [failed, setFailed] = useState(false);
  if (failed && cover) return null;
  if (failed) return <p className="missing-picture">Tranh tạm thời chưa mở được.</p>;
  return <img src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

const coverThemes: Record<string, [string, string]> = {
  'qua-cho-ba': ['cover-sun', '🎨'],
  'bo-cau-ben-cua': ['cover-water', '🕊️'],
  'vi-xep-dep': ['cover-leaf', '🩴'],
  'con-oc-di-dao': ['cover-leaf', '🐌'],
  'hat-do-cua-be-na': ['cover-sun', '🌱'],
  'chiec-la-lam-thuyen': ['cover-water', '🍃'],
};

function Cover({story}: {story: StoryCard}) {
  const [theme, icon] = coverThemes[story.id] ?? ['cover-leaf', '📖'];
  return <div className={`cover ${theme}`} aria-hidden="true">
    <span>{icon}</span>
    {story.cover_url && <Picture url={story.cover_url} alt="" cover />}
  </div>;
}

function Brand() {
  return <a className="brand" href="/"><span className="brand-mark" aria-hidden="true">▰▰</span>Tủ truyện <strong>Song Anh</strong></a>;
}

type ShelfFilters = {search: string; topic: string; state: string; page: number};
const validStoryId = /^[a-z0-9][a-z0-9-]{0,119}$/;

function shelfFilters(history: boolean): ShelfFilters {
  const params = new URLSearchParams(location.search);
  let state = params.get('state') ?? '';
  if (!Object.hasOwn(readingLabels, state) || (history && state === 'unread')) state = '';
  const page = Math.max(1, Math.min(100_000, Math.floor(Number(params.get('page')) || 1)));
  return {page, state, search: (params.get('q') ?? '').slice(0, 120), topic: (params.get('topic') ?? '').slice(0, 60)};
}

function shelfUrl({search, topic, state, page}: ShelfFilters) {
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (topic) params.set('topic', topic);
  if (state) params.set('state', state);
  if (page > 1) params.set('page', String(page));
  if (params.size) return `${location.pathname}?${params}`;
  return location.pathname;
}

function savedActivity(prefix: string) {
  const ids = new Set<string>();
  const recent = load(prefix + recentKey);
  if (recent && validStoryId.test(recent)) ids.add(recent);
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      for (const kind of [activityKey, progressKey]) {
        const start = prefix + kind;
        if (!key?.startsWith(start)) continue;
        const id = key.slice(start.length);
        if (validStoryId.test(id)) ids.add(id);
      }
    }
  } catch { /* Reading still works when storage is blocked. */ }
  const entries: [string, Activity][] = [];
  for (const id of ids) {
    const entry = activity(id, prefix);
    if (entry) entries.push([id, entry]);
  }
  entries.sort(([a, first], [b, second]) => {
    if (a === recent) return -1;
    if (b === recent) return 1;
    return second.lastRead - first.lastRead;
  });
  return new Map(entries);
}

function libraryReturn() {
  const target = new URLSearchParams(location.search).get('from');
  if (target) {
    try {
      const url = new URL(target, location.origin);
      if (url.origin === location.origin && (url.pathname === '/' || url.pathname === '/lich-su')) {
        return url.pathname + url.search + '#shelf-title';
      }
    } catch { /* Use the library when the return URL is invalid. */ }
  }
  return '/';
}

function CatalogPages({page, pages, change, bottom = false}: {
  page: number; pages: number; change: (page: number) => void; bottom?: boolean;
}) {
  let label = 'Chuyển trang danh sách';
  if (bottom) label = 'Chuyển trang cuối danh sách';
  return <nav className="catalog-pages" aria-label={label}>
    <button disabled={page <= 1} onClick={() => change(page - 1)}>← Trước</button>
    <span>Trang {page} / {pages}</span>
    <button disabled={page >= pages} onClick={() => change(page + 1)}>Sau →</button>
  </nav>;
}

function InstallGuide() {
  const standalone = (navigator as Navigator & {standalone?: boolean}).standalone ||
    window.matchMedia('(display-mode: standalone)').matches;
  if (standalone) return null;
  return <details className="install-guide">
    <summary>Cài lên màn hình chính</summary>
    <ul>
      <li>Safari trên iPad: Chia sẻ → Thêm vào màn hình chính → Mở dưới dạng ứng dụng web.</li>
      <li>Chrome: Mở menu → Cài đặt ứng dụng hoặc Thêm vào màn hình chính.</li>
    </ul>
  </details>;
}

function Library({history = false, local}: {history?: boolean; local: boolean}) {
  const prefix = deviceReadingPrefix;
  const [filters, setFilters] = useState(() => shelfFilters(history));
  const [draft, setDraft] = useState(filters.search);
  const [topics, setTopics] = useState<string[]>([]);
  const [entries, setEntries] = useState(() => savedActivity(prefix));
  const heading = useRef<HTMLHeadingElement>(null);
  const jumpToShelf = useRef(location.hash === '#shelf-title');
  const {search, topic, state} = filters;
  const query: CatalogQuery = {page: filters.page, search, topic, selection: 'all', ids: [], history, resume: []};
  if (state === 'unread') {
    query.selection = 'exclude';
    query.ids = [...entries.keys()];
  } else if (history || state) {
    query.selection = 'include';
    query.ids = [...entries].filter(([, entry]) => !state || readingState(entry) === state).map(([id]) => id);
  }
  if (!history) query.resume = [...entries].filter(([, entry]) => !entry.finished).map(([id]) => id).slice(0, 20);
  const {data, error, retry} = useApi<StoryCatalog>('/api/story-catalog', JSON.stringify(query));
  const page = data?.page ?? filters.page;
  const total = data?.total ?? 0;
  const pageSize = data?.pageSize ?? 24;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const currentUrl = shelfUrl({...filters, page});
  const storyPath = (id: string) => `/truyen/${id}?from=${encodeURIComponent(currentUrl)}`;
  const hasFilters = Boolean(draft || topic || state);
  let emptyMessage = 'Không tìm thấy truyện phù hợp.';
  if (history && !entries.size) emptyMessage = 'Những truyện con mở sẽ hiện ở đây.';

  useEffect(() => {
    if (history) document.title = 'Lịch sử đọc · Tủ truyện Song Anh';
    function update() { setEntries(savedActivity(prefix)); }
    window.addEventListener('pageshow', update);
    window.addEventListener('storage', update);
    return () => {
      window.removeEventListener('pageshow', update);
      window.removeEventListener('storage', update);
    };
  }, [history, prefix]);

  useEffect(() => {
    const text = draft.trim();
    if (text === search) return;
    const timer = window.setTimeout(() => setFilters(previous => ({...previous, search: text, page: 1})), 250);
    return () => window.clearTimeout(timer);
  }, [draft, search]);

  useEffect(() => {
    const url = currentUrl + location.hash;
    if (url !== location.pathname + location.search + location.hash) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [currentUrl]);

  useEffect(() => {
    if (data) setTopics(data.topics);
  }, [data]);

  useLayoutEffect(() => {
    if (!data || !jumpToShelf.current) return;
    jumpToShelf.current = false;
    heading.current?.focus({preventScroll: true});
    heading.current?.scrollIntoView({block: 'start'});
  }, [data]);

  function changeFilter(update: Partial<ShelfFilters>) {
    setFilters(previous => ({...previous, search: draft.trim(), ...update, page: 1}));
  }

  function changePage(next: number) {
    jumpToShelf.current = true;
    setFilters(previous => ({...previous, page: next}));
  }

  let current: 'page' | undefined;
  let CardHeading: 'h2' | 'h3' = 'h3';
  if (history) {
    current = 'page';
    CardHeading = 'h2';
  }

  return <>
    <header className="topbar"><div className="wrap"><Brand /><nav aria-label="Điều hướng chính">
      <a href="/lich-su" aria-current={current}>Lịch sử đọc</a>
      {local && <a href="/nguon">Đọc ở nguồn</a>}
      <a href="https://songanh.ap.vn">Trang học ↗</a>
    </nav></div></header>
    <main className="wrap library">
      {!history && <section className="intro">
        <div>
          <h1>Tủ truyện tập đọc</h1>
          {data?.resume && <a className="primary" href={storyPath(data.resume.id)}>Đọc tiếp <span aria-hidden="true">→</span><small>{data.resume.title}</small></a>}
          <InstallGuide />
        </div>
        <div className="shelf-art" aria-hidden="true"><span className="sun" /><span className="book book-back" /><span className="book book-front">Aa<span>✿</span></span></div>
      </section>}
      <section aria-labelledby="shelf-title" className="shelf">
        <div className="shelf-head">
          {history && <h1 id="shelf-title" tabIndex={-1} ref={heading}>Lịch sử đọc</h1>}
          {!history && <h2 id="shelf-title" tabIndex={-1} ref={heading}>Chọn truyện</h2>}
          <div className="filters shelf-filters" role="search" aria-label="Tìm và lọc truyện">
            <label className="shelf-search"><span>Tìm truyện</span><input type="search" value={draft} maxLength={120}
              placeholder="Tên truyện hoặc tác giả" onChange={event => setDraft(event.target.value)} /></label>
            <label><span>Nhóm truyện</span><select value={topic} onChange={event => changeFilter({topic: event.target.value})}>
              <option value="">Tất cả nhóm</option>
              {topic && !topics.includes(topic) && <option value={topic}>{topic}</option>}
              {topics.map(name => <option value={name} key={name}>{name}</option>)}
            </select></label>
            <label><span>Trạng thái đọc</span><select value={state} onChange={event => changeFilter({state: event.target.value})}>
              <option value="">Tất cả trạng thái</option>
              <option value="finished">Đã đọc</option>
              <option value="reading">Đang đọc</option>
              {!history && <option value="unread">Chưa đọc</option>}
            </select></label>
            {hasFilters && <button className="clear-filters" onClick={() => {
              setDraft('');
              changeFilter({search: '', topic: '', state: ''});
            }}>Xóa bộ lọc</button>}
          </div>
        </div>
        {!data && <Status error={error} retry={retry} />}
        {data && <div className="catalog-summary">
          <p role="status">{total > 0 && <>{(page - 1) * pageSize + 1}–{(page - 1) * pageSize + data.stories.length} / </>}{total} truyện</p>
          {pages > 1 && <CatalogPages page={page} pages={pages} change={changePage} />}
        </div>}
        {data && !data.stories.length && <p className="status">{emptyMessage}</p>}
        {data && data.stories.length > 0 && <div className="grid">
          {data.stories.map(story => {
            const entry = entries.get(story.id) ?? null;
            const progress = readingState(entry);
            return <a className="card" key={story.id} href={storyPath(story.id)}>
              <Cover story={story} />
              <div className="card-info">
                <span className="topic">{story.topic}</span>
                <CardHeading>{story.title}</CardHeading>
                <span className={`reading-state is-${progress}`}>{readingLabels[progress]}</span>
                {history && entry && entry.lastRead > 0 && <small><time dateTime={new Date(entry.lastRead).toISOString()}>
                  {new Date(entry.lastRead).toLocaleString('vi-VN', {dateStyle: 'short', timeStyle: 'short'})}
                </time></small>}
              </div>
            </a>;
          })}
        </div>}
        {data && pages > 1 && <CatalogPages page={page} pages={pages} change={changePage} bottom />}
      </section>
    </main>
  </>;
}

const sourceNames = {truyenthieunhi: 'Truyện Thiếu Nhi', readkidz: 'ReadKidz'};
const linkPageSize = 24;

function Sources() {
  const {data, error, retry} = useApi<SourceLink[]>('/api/source-links');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(linkPageSize);
  const keyword = search.trim().normalize('NFC').toLocaleLowerCase('vi');
  const visible = data?.filter(link => (!source || link.source === source) && `${link.title} ${link.topic}`.toLocaleLowerCase('vi').includes(keyword));

  return <>
    <header className="topbar"><div className="wrap"><Brand /><a className="back" href="/">← Tủ truyện</a></div></header>
    <main className="wrap source-library">
      <h1>Đọc ở nguồn</h1>
      <p>Chọn truyện tiếng Việt để mở trên Truyện Thiếu Nhi hoặc ReadKidz.</p>
      {!data && <Status error={error} retry={retry} />}
      {data && <>
        <div className="filters">
          <label><span>Tìm truyện ở nguồn</span><input type="search" value={search} placeholder="Tên truyện hoặc chủ đề" onChange={event => {setSearch(event.target.value); setLimit(linkPageSize);}} /></label>
          <label><span>Nguồn</span><select value={source} onChange={event => {setSource(event.target.value); setLimit(linkPageSize);}}>
            <option value="">Cả hai nguồn</option>
            <option value="truyenthieunhi">Truyện Thiếu Nhi</option>
            <option value="readkidz">ReadKidz</option>
          </select></label>
        </div>
        <p className="source-count" role="status">{visible?.length ?? 0} truyện</p>
        {visible && visible.length > 0 && <ul className="source-list">
          {visible.slice(0, limit).map(link => <li key={link.url}><a href={link.url} target="_blank" rel="noreferrer">
            <span><strong>{link.title}</strong><small>{sourceNames[link.source]} · {link.topic}</small></span><span aria-hidden="true">↗</span>
          </a></li>)}
        </ul>}
        {visible && visible.length > limit && <button className="more-links" onClick={() => setLimit(limit + linkPageSize)}>Xem thêm truyện</button>}
      </>}
    </main>
  </>;
}

function renderBlock(block: Block): ReactNode {
  if (block.kind === 'image') return <figure><Picture url={block.value} alt={block.alt} /></figure>;
  if (block.kind === 'heading') return <h2>{block.value}</h2>;
  return <p>{block.value}</p>;
}

function placeId(block: Block) {
  return `${block.page}:${block.position}`;
}

function readPlace(story: Story, saved: string | null) {
  if (!saved || !/^\d+(?::\d+)?$/.test(saved)) return null;
  const [page, position] = saved.split(':').map(Number);
  let block: Block | undefined;
  // Older bookmarks stored a page number for a book and a block index for an article.
  if (story.mode === 'article' && position === undefined) block = story.blocks[page];
  else block = story.blocks.find(item => item.page === page && item.position === (position ?? 0)) ?? story.blocks.find(item => item.page === page);
  if (!block) return null;
  return placeId(block);
}

function StorySource({story}: {story: Story}) {
  const credits = story.credits;
  if (credits && 'edition' in credits) return <footer className="source story-credits" aria-label="Nguồn và quyền sử dụng">
    <p>{credits.edition}</p>
    <p>Minh họa: {credits.illustrator} · {credits.rights}</p>
    {story.source_url && <p><a href={story.source_url} target="_blank" rel="noreferrer">Bản gốc ↗</a></p>}
    {credits.originalUrl && <p><a href={credits.originalUrl} target="_blank" rel="noreferrer">Tư liệu đối chiếu ↗</a></p>}
  </footer>;
  if (!story.source_url) return null;
  if (!credits) return <p className="source"><a href={story.source_url} target="_blank" rel="noreferrer">Mở truyện ở nguồn gốc ↗</a></p>;

  const {illustrator, translator, licenseUrl, originalUrl} = credits;
  const [, , kind, version] = new URL(licenseUrl).pathname.split('/');
  return <footer className="source story-credits" aria-label="Nguồn và giấy phép">
    <p>Minh họa: {illustrator} · Dịch: {translator}</p>
    <p>
      <a href={story.source_url} target="_blank" rel="noreferrer">Storybooks Canada ↗</a>
      {originalUrl && <> · <a href={originalUrl} target="_blank" rel="noreferrer">African Storybook ↗</a></>}
      {' · '}<a href={licenseUrl} target="_blank" rel="noreferrer">CC {kind.toUpperCase()} {version}</a>
    </p>
    <p>Trình bày lại để đọc cuộn.</p>
  </footer>;
}

const readerThemes = {light: 'Sáng', dark: 'Tối', paper: 'Máy đọc sách'};
type ReaderTheme = keyof typeof readerThemes;

function isReaderTheme(value: string | null): value is ReaderTheme {
  return value !== null && Object.hasOwn(readerThemes, value);
}

function Book({story}: {story: Story}) {
  const prefix = deviceReadingPrefix;
  const back = libraryReturn();
  let backLabel = '← Tủ truyện';
  if (back.startsWith('/lich-su')) backLabel = '← Lịch sử đọc';
  const key = `${prefix}${progressKey}${story.id}`;
  const modeKey = `${key}:mode`;
  const themeKey = prefix + readerThemeKey;
  const canTurn = story.mode === 'pages' && story.page_count > 1;
  const [initialPlace] = useState(() => readPlace(story, load(key)));
  const [paged, setPaged] = useState(() => canTurn && load(modeKey) === 'pages');
  const [page, setPage] = useState(() => Number(initialPlace?.split(':')[0]) || 1);
  const [size, setSize] = useState(() => Math.round(number(sizeKey, 0, 2)));
  const [theme, setTheme] = useState<ReaderTheme>(() => {
    const saved = load(themeKey);
    if (isReaderTheme(saved)) return saved;
    return 'light';
  });
  const [fullscreen, setFullscreen] = useState(false);
  const [finished, setFinished] = useState(() => activity(story.id, prefix)?.finished ?? false);
  const place = useRef(initialPlace);
  const displayOffset = useRef<number | null>(null);
  const nativeFullscreen = useRef(false);
  const barRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const touchStart = useRef<{x: number; y: number} | null>(null);

  const rememberView = useCallback(() => {
    if (window.scrollY <= 0 && (!paged || page === 1)) {
      place.current = null;
      displayOffset.current = 0;
      return;
    }
    const top = (barRef.current?.getBoundingClientRect().bottom ?? 0) + 12;
    const markers = Array.from(contentRef.current?.querySelectorAll<HTMLElement>('[data-place]') ?? []);
    const visible = markers.find(mark => mark.getBoundingClientRect().bottom > top) ?? markers[markers.length - 1];
    const id = visible?.dataset.place;
    if (!id) return;
    const bounds = visible.getBoundingClientRect();
    displayOffset.current = Math.max(0, Math.min(.99, (top - bounds.top) / Math.max(bounds.height, 1)));
    place.current = id;
    save(key, id);
  }, [key, page, paged]);

  useEffect(() => {
    document.title = `${story.title} · Tủ truyện Song Anh`;
    rememberReading(story.id, prefix);
  }, [story.id, story.title, prefix]);

  useLayoutEffect(() => {
    const marks = Array.from(contentRef.current?.querySelectorAll<HTMLElement>('[data-place]') ?? []);
    const anchor = marks.find(mark => mark.dataset.place === place.current);
    const readingTop = () => (barRef.current?.getBoundingClientRect().bottom ?? 0) + 12;
    const offset = displayOffset.current ?? 0;
    displayOffset.current = null;
    if (anchor && (anchor !== marks[0] || !paged || offset > 0)) {
      const bounds = anchor.getBoundingClientRect();
      const top = bounds.top + bounds.height * offset + window.scrollY - readingTop();
      window.scrollTo(0, top);
    } else {
      window.scrollTo(0, 0);
    }

    // Keep the logical bookmark after restoring it even when the last paragraph cannot scroll up to the header.
    const restoredY = window.scrollY;
    let moved = false;
    let timer = 0;
    function remember() {
      moved ||= window.scrollY !== restoredY;
      if (!moved) return;
      const top = readingTop();
      const visible = marks.find(mark => mark.getBoundingClientRect().bottom > top)?.dataset.place;
      if (!visible) return;
      place.current = visible;
      save(key, visible);
    }
    function scroll() {
      window.clearTimeout(timer);
      timer = window.setTimeout(remember, 150);
    }
    window.addEventListener('scroll', scroll, {passive: true});
    window.addEventListener('pagehide', remember);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('pagehide', remember);
    };
  }, [key, paged, page, size, theme, fullscreen]);

  useEffect(() => {
    function onFullscreenChange() {
      if (document.fullscreenElement === document.documentElement) {
        nativeFullscreen.current = true;
        return;
      }
      if (!nativeFullscreen.current) return;
      nativeFullscreen.current = false;
      if (displayOffset.current === null) rememberView();
      setFullscreen(false);
    }

    function onEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || !fullscreen || document.fullscreenElement) return;
      rememberView();
      setFullscreen(false);
    }

    document.addEventListener('fullscreenchange', onFullscreenChange);
    window.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      window.removeEventListener('keydown', onEscape);
    };
  }, [fullscreen, rememberView]);

  async function toggleFullscreen() {
    rememberView();
    if (fullscreen) {
      if (nativeFullscreen.current && document.fullscreenElement) {
        try { await document.exitFullscreen(); } catch { return; }
      }
      setFullscreen(false);
      return;
    }
    if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen();
        nativeFullscreen.current = document.fullscreenElement === document.documentElement;
      } catch { /* The in-page view also works when the browser blocks fullscreen. */ }
    }
    setFullscreen(true);
  }

  function changeTheme(value: string) {
    if (!isReaderTheme(value)) return;
    rememberView();
    setTheme(value);
    save(themeKey, value);
  }

  function changeSize(next: number) {
    rememberView();
    setSize(next);
    save(sizeKey, String(next));
  }

  function switchMode(next: boolean) {
    if (next === paged) return;
    rememberView();
    setPage(Number(place.current?.split(':')[0]) || 1);
    setPaged(next);
    if (next) save(modeKey, 'pages');
    else save(modeKey, 'continuous');
  }

  function turn(next: number) {
    if (next < 1 || next > story.page_count || next === page) return;
    const first = story.blocks.find(block => block.page === next);
    if (!first) return;
    place.current = placeId(first);
    setPage(next);
    save(key, place.current);
    titleRef.current?.focus({preventScroll: true});
  }

  function toggleFinished() {
    const next = !finished;
    rememberReading(story.id, prefix, next);
    setFinished(next);
  }

  const visible = story.blocks.filter(block => !paged || block.page === page);
  let layout = 'reading article';
  if (paged) layout = 'reading paged';
  const spread = paged && visible[0]?.kind === 'image' && visible.length > 1 && visible.filter(block => block.kind === 'image').length === 1;
  if (spread) layout += ' spread';
  const rendered = visible.map(block => <div className={`block block-${block.kind}`} data-place={placeId(block)} key={placeId(block)}>{renderBlock(block)}</div>);
  let viewClass = `reader-view reader-${theme}`;
  let fullscreenLabel = 'Toàn màn hình';
  if (fullscreen) {
    viewClass += ' is-fullscreen';
    fullscreenLabel = 'Thoát toàn màn hình';
  }

  return <div className={viewClass}>
    <header className="topbar reader-bar" ref={barRef}><div className="wrap">
      <a className="back" href={back}>{backLabel}</a>
      {canTurn && <div className="reading-modes" role="group" aria-label="Cách đọc">
        <button aria-pressed={!paged} onClick={() => switchMode(false)}>Cuộn liên tục</button>
        <button aria-pressed={paged} onClick={() => switchMode(true)}>Lật trang</button>
      </div>}
      <div className="reader-tools" role="group" aria-label="Hiển thị trang đọc">
        <select aria-label="Kiểu hiển thị" value={theme} onChange={event => changeTheme(event.target.value)}>
          {Object.entries(readerThemes).map(([name, label]) => <option key={name} value={name}>{label}</option>)}
        </select>
        <div className="type-controls" role="group" aria-label="Cỡ chữ">
          <button disabled={size === 0} aria-label="Giảm cỡ chữ" onClick={() => changeSize(size - 1)}>A−</button>
          <button disabled={size === 2} aria-label="Tăng cỡ chữ" onClick={() => changeSize(size + 1)}>A+</button>
        </div>
        <button className="reader-fullscreen" onClick={toggleFullscreen}>{fullscreenLabel}</button>
      </div>
    </div></header>
    <main className="wrap reader">
      <div className="story-heading"><p className="eyebrow">{story.topic}</p><h1 tabIndex={-1} ref={titleRef}>{story.title}</h1>{story.author && <p>{story.author}</p>}</div>
      <article className={`${layout} size-${size}`} ref={contentRef} aria-label="Nội dung truyện" onTouchStart={event => {
        if (paged && event.touches.length === 1) touchStart.current = {x: event.touches[0].clientX, y: event.touches[0].clientY};
        else touchStart.current = null;
      }} onTouchCancel={() => {touchStart.current = null;}} onTouchEnd={event => {
        const start = touchStart.current;
        touchStart.current = null;
        const end = event.changedTouches[0];
        if (!start || !end || event.touches.length) return;
        const delta = end.clientX - start.x;
        if (Math.abs(delta) < 75 || Math.abs(end.clientY - start.y) > 50) return;
        if (delta < 0) turn(page + 1);
        else turn(page - 1);
      }}>
        {spread && rendered[0]}
        {spread && <div className="spread-copy">{rendered.slice(1)}</div>}
        {!spread && rendered}
      </article>
      {paged && <nav className="page-nav" aria-label="Lật trang">
        <button disabled={page === 1} onClick={() => turn(page - 1)}>← Trang trước</button>
        <span aria-live="polite">Trang {page} / {story.page_count}</span>
        <button disabled={page === story.page_count} onClick={() => turn(page + 1)}>Trang sau →</button>
      </nav>}
      {(!paged || page === story.page_count) && <div className="reading-finish">
        <button aria-pressed={finished} onClick={toggleFinished}>Đọc xong</button>
        {finished && <span role="status">Đã đọc</span>}
      </div>}
      <StorySource story={story} />
    </main>
  </div>;
}

function Reader({id}: {id: string}) {
  const {data, error, retry} = useApi<Story>(`/api/stories/${id}`);
  if (data) return <Book story={data} />;
  return <main className="wrap"><p><a href={libraryReturn()}>← Tủ truyện</a></p><Status error={error} retry={retry} /></main>;
}

export default function App() {
  const local = isLocal(location.hostname);
  const id = /^\/truyen\/([a-z0-9][a-z0-9-]{0,119})\/?$/.exec(location.pathname)?.[1];
  if (id) return <Reader id={id} />;
  if (location.pathname === '/lich-su') return <Library history local={local} />;
  if (location.pathname === '/nguon' && local) return <Sources />;
  if (location.pathname !== '/') return <main className="wrap status"><h1>Không tìm thấy trang</h1><a href="/">← Tủ truyện</a></main>;
  return <Library local={local} />;
}
