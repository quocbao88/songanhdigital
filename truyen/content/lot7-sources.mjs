const world = 'Cổ tích thế giới';
const aesop = 'Ngụ ngôn Aesop';
const folk = 'Ngụ ngôn dân gian';
const viet = 'Truyện Việt Nam';
const kindness = 'Chuyện tử tế';

export const pg = id => `https://www.gutenberg.org/cache/epub/${id}/`;
const book = id => `${pg(id)}pg${id}-images.html`;
export const art = (artist, id, file) => [artist, `${pg(id)}images/${file}`];
export const winter = number => art('Milo Winter', 19994, `i${number}_th.jpg`);

export const editions = {
  panch: ['Bản kể từ Panchatantra, bản Anh ngữ của Arthur W. Ryder (1925).', 'Dân gian Ấn Độ', folk,
    'https://franpritchett.com/00litlinks/panchatantra_ryder/'],
  hito: ['Phỏng theo The Story of the Washerman’s Jackass trong Hitopadesha, bản Edwin Arnold (1861).',
    'Dân gian Ấn Độ', folk, 'https://www.wisdomlib.org/hinduism/book/the-book-of-good-counsels/d/doc116154.html'],
  townsend: ['Bản kể từ Three Hundred Æsop’s Fables, bản George F. Townsend (1867).', 'Aesop', aesop, book(21)],
  jacobs: ['Bản kể từ The Fables of Aesop, bản Joseph Jacobs (1894).', 'Aesop', aesop, book(28)],
  winter: ['Bản kể từ The Aesop for Children, minh họa Milo Winter (1919).', 'Aesop', aesop, book(19994)],
  rackham: ['Bản kể từ Æsop’s Fables, bản V. S. Vernon Jones (1912).', 'Aesop', aesop, book(11339)],
  potter: ['Bản kể từ The Tale of Squirrel Nutkin, bản Beatrix Potter (1903).', 'Beatrix Potter', world, book(14872)],
  hauff: ['Bản kể từ The Story of Little Muck, ấn bản The Little Glass Man and Other Stories (1893).', 'Wilhelm Hauff', world, book(45606)],
  andersen: ['Bản kể từ truyện cổ tích của Hans Christian Andersen, xuất bản lần đầu trong thế kỷ XIX.', 'Hans Christian Andersen', world, book(27200)],
  stickney: ['Bản kể từ Hans Andersen’s Fairy Tales, tuyển chọn J. H. Stickney (1914).', 'Hans Christian Andersen', world, book(32571)],
  stickney2: ['Bản kể từ Hans Andersen’s Fairy Tales, tuyển chọn J. H. Stickney (1915).', 'Hans Christian Andersen', world, book(32572)],
  dulac: ['Bản kể từ Stories from Hans Andersen, ấn bản có tranh Edmund Dulac (1911).', 'Hans Christian Andersen', world, book(17860)],
  collodi: ['Bản kể từ Le avventure di Pinocchio của Carlo Collodi (1883).', 'Carlo Collodi', world, book(500)],
  wilde: ['Bản kể từ The Star-Child trong A House of Pomegranates (1891).', 'Oscar Wilde', world, book(873)],
  maui: ['Bản kể từ Legends of Ma-ui của W. D. Westervelt (1910).', 'Dân gian Polynesia', world, book(32601)],
  baum: ['Bản kể từ The Wonderful Wizard of Oz (1900).', 'L. Frank Baum', world, book(55)],
  hoffmann: ['Bản kể từ Nutcracker and Mouse-King, bản dịch của Mrs. St. Simon (1853).', 'E. T. A. Hoffmann', world,
    'https://en.wikisource.org/wiki/Nutcracker_and_Mouse-King'],
  hawthorne: ['Bản kể từ A Wonder-Book for Girls and Boys (1851).', 'Nathaniel Hawthorne', world, book(32242)],
  baldwin: ['Bản kể từ Old Greek Stories của James Baldwin (1895).', 'Thần thoại Hy Lạp', world, book(11582)],
  arabian: ['Bản kể từ The History of Ali Baba trong The Arabian Nights Entertainments (1914).', 'Nghìn lẻ một đêm', world, book(19860)],
  steel: ['Bản kể từ English Fairy Tales, bản Flora Annie Steel (1918).', 'Dân gian Anh', world,
    'https://www.gutenberg.org/files/17034/17034-h/17034-h.htm'],
  japan: ['Bản kể từ Myths & Legends of Japan, ấn bản F. Hadland Davis (1912).', 'Dân gian Nhật Bản', world, book(45723)],
  ban: ['Dựa trên tích dân gian Rét nàng Bân. Bản kể của Tủ truyện Song Anh.', 'Dân gian Việt Nam', viet,
    'https://mnlongbiena.hanoi.edu.vn/tho-truyen-danh-cho-be-5-6-tuoi/truyen-ret-nang-ban/ct/9251/1083132'],
  giap: ['Dựa trên giai thoại vịnh bèo về Trạng nguyên Giáp Hải, nhân vật thế kỷ XVI.', 'Giai thoại Việt Nam', viet,
    'https://bacninh.nssc.gov.vn/giap-hai/'],
  cicada: ['Bản kể từ tích khuyên vua Ngô trong Thuyết uyển, truyện được ghi lại thời Hán.', 'Dân gian Trung Hoa', folk,
    'https://ctext.org/text.pl?if=en&node=550781'],
  nicholas: ['Bản kể từ truyền thuyết Nicholas tặng quà trong Legenda Aurea thế kỷ XIII.', 'Truyền thuyết dân gian', kindness,
    'https://www.stnicholascenter.org/who-is-st-nicholas/stories-legends/classic-sources/the-golden-legend'],
};
