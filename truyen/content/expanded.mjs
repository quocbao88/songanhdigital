import vietnamese from './expanded-viet.mjs';
import world from './expanded-world.mjs';
import original from './expanded-original.mjs';

const editions = new Map();
for (const [id, source] of [...vietnamese, ...world, ...original]) {
  if (editions.has(id)) throw new Error(`Truyện có hai bản mở rộng: ${id}`);
  editions.set(id, source);
}

export function expand(story) {
  const edition = editions.get(story.id);
  if (!edition) return story;

  const blocks = [];
  const pictures = new Set();
  for (const [heading, art, alt, paragraphs] of edition.scenes) {
    if (heading) blocks.push({kind: 'heading', value: heading, alt: ''});
    if (art) {
      let value;
      if (art === 'cover') value = story.coverUrl;
      else if (art.startsWith('https://')) value = art;
      else value = `/story-art/scenes/${art}.webp`;
      if (!value || !alt.trim() || pictures.has(value)) {
        throw new Error(`Thiếu minh họa, mô tả hoặc tranh bị dùng lại: ${story.id}`);
      }
      pictures.add(value);
      blocks.push({kind: 'image', value, alt});
    }
    for (const value of paragraphs) blocks.push({kind: 'text', value, alt: ''});
  }
  if (pictures.size < 2) throw new Error(`Cần ít nhất hai tranh theo cảnh: ${story.id}`);

  const credits = {
    edition: edition.credit,
    illustrator: edition.illustrator ?? 'Tủ truyện Song Anh',
    rights: edition.rights ?? 'Tranh tạo riêng cho tủ bằng ImageGen.',
    originalUrl: edition.reference ?? story.credits?.originalUrl ?? null,
  };
  let coverUrl = story.coverUrl;
  if (!coverUrl || !coverUrl.startsWith('/')) coverUrl = pictures.values().next().value;

  return {
    ...story,
    mode: 'article',
    coverUrl,
    sourceUrl: edition.source ?? story.sourceUrl,
    permission: `${credits.edition} ${credits.rights}`,
    credits,
    pages: [blocks],
  };
}

export function expandedStories(stories) {
  const byId = new Map(stories.map(story => [story.id, story]));
  return [...editions.keys()].map(id => {
    const story = byId.get(id);
    if (!story) throw new Error(`Bản mở rộng thiếu mã truyện trong tủ: ${id}`);
    return expand(story);
  });
}
