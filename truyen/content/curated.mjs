const oldArt = 'Tranh thuộc phạm vi công cộng.';
const newArt = 'Tranh tạo riêng cho tủ bằng ImageGen.';
const folkEdition = 'Truyện dân gian Việt Nam · bản kể cho bé lớp 1.';
const aesopBook = 'https://www.gutenberg.org/ebooks/19994';
const aesopFiles = 'https://www.gutenberg.org/cache/epub/19994/';

export function article(lot, id, title, topic, author, paragraphs, alt, coverUrl, sourceUrl, credits) {
  return {
    id: `${lot}-${id}`,
    title,
    topic,
    author,
    language: 'vi',
    mode: 'article',
    sourceUrl,
    coverUrl,
    permission: `${credits.edition} ${credits.rights}`,
    credits,
    pages: [[
      {kind: 'image', value: coverUrl, alt},
      ...paragraphs.map(value => ({kind: 'text', value, alt: ''})),
    ]],
  };
}

export function curated(lot, {viet, aesop, tuTe, localAesop = false}) {
  return [
    ...viet.map(([id, title, , alt, originalUrl, paragraphs, edition = folkEdition]) => {
      let author = 'Dân gian Việt Nam';
      if (edition !== folkEdition) author = 'Tủ truyện Song Anh';
      return article(lot, id, title, 'Truyện Việt Nam', author, paragraphs, alt,
        `/story-art/${lot}/${id}.webp`, null, {
          edition, illustrator: 'Tủ truyện Song Anh', rights: newArt, originalUrl,
        });
    }),
    ...aesop.map(([id, title, number, alt, paragraphs]) => {
      let image = `${aesopFiles}images/i${number}_th.jpg`;
      let illustrator = 'Milo Winter';
      let rights = oldArt;
      if (localAesop) {
        image = `/story-art/${lot}/${id}.webp`;
        illustrator = 'Tủ truyện Song Anh';
        rights = newArt;
      }
      return article(lot, id, title, 'Ngụ ngôn Aesop', 'Aesop', paragraphs, alt,
        image, `${aesopFiles}pg19994-images.html#img_images_i${number}_th.jpg`, {
          edition: 'Bản kể tiếng Việt từ The Aesop for Children (1919).',
          illustrator, rights, originalUrl: aesopBook,
        });
    }),
    ...tuTe.map(([id, title, alt, paragraphs]) => article(
      lot, id, title, 'Chuyện tử tế', 'Tủ truyện Song Anh', paragraphs, alt,
      `/story-art/${lot}/${id}.webp`, null, {
        edition: 'Truyện được viết riêng cho Tủ truyện Song Anh.',
        illustrator: 'Tủ truyện Song Anh', rights: newArt, originalUrl: null,
      },
    )),
  ];
}
