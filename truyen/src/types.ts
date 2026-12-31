export type StoryCard = {
  id: string;
  title: string;
  author: string;
  topic: string;
  cover_url: string | null;
  mode: 'pages' | 'article';
  page_count: number;
};

export type Block = {
  page: number;
  position: number;
  kind: 'text' | 'heading' | 'image';
  value: string;
  alt: string;
};

export type StoryCredits =
  | {illustrator: string; translator: string; licenseUrl: string; originalUrl: string | null}
  | {illustrator: string; edition: string; rights: string; originalUrl: string | null};

export type Story = StoryCard & {source_url: string | null; credits: StoryCredits | null; blocks: Block[]};

export type CatalogQuery = {
  page: number;
  search: string;
  topic: string;
  selection: 'all' | 'include' | 'exclude';
  ids: string[];
  history: boolean;
  resume: string[];
};

export type StoryCatalog = {
  stories: StoryCard[];
  topics: string[];
  total: number;
  page: number;
  pageSize: number;
  resume: Pick<StoryCard, 'id' | 'title'> | null;
};

export type SourceLink = {
  url: string;
  title: string;
  topic: string;
  source: 'truyenthieunhi' | 'readkidz';
};

export function isLocal(hostname: string) {
  return ['localhost', '127.0.0.1', '[::1]'].includes(hostname);
}
