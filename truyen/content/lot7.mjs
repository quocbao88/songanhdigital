import {article} from './curated.mjs';
import eva from './lot7-eva.mjs';
import top from './lot7-top.mjs';
import {editions} from './lot7-sources.mjs';

function selected(entries, site) {
  return entries.map(([id, title, edition, reference, discovery, alt, paragraphs, illustration]) => {
    const [name, author, topic, book] = editions[edition];
    let cover = `/story-art/lot7/${id}.webp`;
    let artist = 'Tủ truyện Song Anh';
    let rights = 'Tranh tạo riêng cho tủ bằng ImageGen.';
    if (illustration) {
      [artist, cover] = illustration;
      rights = 'Tranh từ ấn bản thuộc phạm vi công cộng.';
    }
    const sourceUrl = new URL(reference, book).href;
    return article('lot7', id, title, topic, author, paragraphs, alt, cover, sourceUrl, {
      edition: name,
      illustrator: artist,
      rights,
      originalUrl: new URL(discovery, site).href,
    });
  });
}

export default [
  ...selected(eva, 'https://eva.vn/nuoi-con-iq-eq/'),
  ...selected(top, 'https://truyencotich.top/doc-truyen/'),
];
