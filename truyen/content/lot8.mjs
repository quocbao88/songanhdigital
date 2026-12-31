import {article} from './curated.mjs';
import fables from './lot8-ngu-ngon.mjs';
import {andersen, japanese} from './lot8-the-gioi.mjs';
import vietnamese from './lot8-viet.mjs';

const lot = 'lot8';
const world = 'Cổ tích thế giới';
const aesop = 'https://www.gutenberg.org/cache/epub/19994/';
const gutenbergBook = id => `https://www.gutenberg.org/cache/epub/${id}/pg${id}-images.html`;

function illustrated(id, title, topic, author, edition, source, alt, paragraphs) {
  return article(lot, id, title, topic, author, paragraphs, alt, `/story-art/${lot}/${id}.webp`, source, {
    edition, illustrator: 'Tủ truyện Song Anh', rights: 'Tranh tạo cho tủ bằng ImageGen.', originalUrl: null,
  });
}

export default [
  ...fables.map(([id, title, number, alt, paragraphs]) => {
    const image = `i${number}_th.jpg`;
    return article(lot, id, title, 'Ngụ ngôn Aesop', 'Aesop', paragraphs, alt, `${aesop}images/${image}`,
      `${aesop}pg19994-images.html#img_images_${image}`, {
        edition: 'Kể lại từ The Aesop for Children (1919).', illustrator: 'Milo Winter',
        rights: 'Tranh từ ấn bản thuộc phạm vi công cộng.', originalUrl: null,
      });
  }),
  ...andersen.map(([id, title, book, page, alt, paragraphs]) => {
    let year = 1914;
    if (book === 32572) year = 1915;
    return illustrated(id, title, world, 'Hans Christian Andersen', `Kể lại từ Hans Andersen’s Fairy Tales, bản J. H. Stickney (${year}).`,
      `${gutenbergBook(book)}#Page_${page}`, alt, paragraphs);
  }),
  ...japanese.map(([id, title, chapter, alt, paragraphs]) =>
    illustrated(id, title, world, 'Dân gian Nhật Bản', 'Kể lại từ Japanese Fairy Tales, bản Yei Theodora Ozaki (1908).',
      `${gutenbergBook(4018)}#:~:text=${encodeURIComponent(chapter)}`, alt, paragraphs)),
  ...vietnamese.map(([id, title, author, source, alt, paragraphs]) =>
    illustrated(id, title, 'Truyện Việt Nam', author, 'Bản kể cho bé lớp 1 dựa trên tích dân gian.', source, alt, paragraphs)),
];
