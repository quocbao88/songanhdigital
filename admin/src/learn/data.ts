/**
 * Nội dung ôn tập tiếng Anh lớp 1, cuối học kỳ I (2026–2027), soạn theo đề cương của lớp.
 * Từ vựng và mẫu câu lấy đúng theo đề cương; hình minh họa dùng emoji; riêng phần Speaking dùng tranh cắt từ đề (tải sau khi đăng nhập).
 */

import {cards as photo, img} from './sceneData';

export type Word = {en: string; vi: string; pic?: string; /** cụm danh từ dùng trong câu, nếu khác en */ it?: string};

export const noun = (w: Word) => w.en.replace(/^(a|an|the) /, '');
export const phrase = (w: Word) => w.it ?? w.en;

/* ---------- Unit 1: My classroom ---------- */
export const classroom: Word[] = [
  {en: 'a desk', vi: 'bàn học'},
  {en: 'a student', vi: 'học sinh', pic: '🧑‍🎓'},
  {en: 'a pencil', vi: 'bút chì', pic: '✏️'},
  {en: 'a pen', vi: 'bút mực', pic: '🖊️'},
  {en: 'a crayon', vi: 'bút sáp màu', pic: '🖍️'},
  {en: 'a map', vi: 'bản đồ', pic: '🗺️'},
  {en: 'a clock', vi: 'đồng hồ', pic: '🕒'},
  {en: 'a computer', vi: 'máy tính', pic: '💻'},
  {en: 'a book', vi: 'quyển sách', pic: '📕'},
  {en: 'a chair', vi: 'cái ghế', pic: '🪑'},
  {en: 'a picture', vi: 'bức tranh', pic: '🖼️'},
  {en: 'an eraser', vi: 'cục tẩy'},
  {en: 'paper', vi: 'giấy', pic: '📄'},
  {en: 'classroom', vi: 'lớp học', pic: '🏫', it: 'a classroom'},
];

export const numbers: Word[] = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].map((en, i) => ({
  en,
  vi: ['một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'][i],
  pic: String(i + 1),
}));

export const colors = [
  {en: 'red', vi: 'màu đỏ', hex: '#ff3b30'},
  {en: 'yellow', vi: 'màu vàng', hex: '#ffcc00'},
  {en: 'blue', vi: 'màu xanh dương', hex: '#0a84ff'},
  {en: 'green', vi: 'màu xanh lá', hex: '#34c759'},
  {en: 'orange', vi: 'màu cam', hex: '#ff9500'},
  {en: 'purple', vi: 'màu tím', hex: '#af52de'},
  {en: 'pink', vi: 'màu hồng', hex: '#ff6fae'},
  {en: 'brown', vi: 'màu nâu', hex: '#a2845e'},
  {en: 'black', vi: 'màu đen', hex: '#1d1d1f'},
  {en: 'white', vi: 'màu trắng', hex: '#ffffff'},
];

/* ---------- Unit 2: My world ---------- */
export const world: Word[] = [
  {en: 'a frog', vi: 'con ếch', pic: '🐸'},
  {en: 'a bug', vi: 'con bọ', pic: '🐛'},
  {en: 'a tree', vi: 'cái cây', pic: '🌳'},
  {en: 'a river', vi: 'dòng sông', pic: '🏞️'},
  {en: 'a rock', vi: 'hòn đá', pic: '🪨'},
  {en: 'a bird', vi: 'con chim', pic: '🐦'},
  {en: 'a butterfly', vi: 'con bướm', pic: '🦋'},
  {en: 'a star', vi: 'ngôi sao', pic: '⭐'},
  {en: 'a flower', vi: 'bông hoa', pic: '🌸'},
  {en: 'a cloud', vi: 'đám mây', pic: '☁️'},
  {en: 'a bush', vi: 'bụi cây', pic: '🌿'},
  {en: 'the sun', vi: 'mặt trời', pic: '☀️'},
  {en: 'the sky', vi: 'bầu trời', pic: '🌤️'},
  {en: 'the moon', vi: 'mặt trăng', pic: '🌙'},
];

export const prepositions: Word[] = [
  {en: 'in', vi: 'ở trong'},
  {en: 'on', vi: 'ở trên'},
  {en: 'under', vi: 'ở dưới'},
];

export const plural: Record<string, string> = {
  frog: 'frogs',
  bug: 'bugs',
  tree: 'trees',
  rock: 'rocks',
  bird: 'birds',
  butterfly: 'butterflies',
  star: 'stars',
  flower: 'flowers',
  cloud: 'clouds',
  bush: 'bushes',
};

/** Cảnh vị trí: vật nhỏ (item) đặt in / on / under vật lớn (base). base 'sky' là khung trời xanh. */
export const scenes: {item: string; base: string; pos: 'in' | 'on' | 'under'}[] = [
  {item: 'butterfly', base: 'flower', pos: 'on'},
  {item: 'bird', base: 'tree', pos: 'in'},
  {item: 'bug', base: 'rock', pos: 'under'},
  {item: 'frog', base: 'rock', pos: 'on'},
  {item: 'cloud', base: 'sky', pos: 'in'},
  {item: 'star', base: 'sky', pos: 'in'},
  {item: 'frog', base: 'river', pos: 'in'},
  {item: 'bug', base: 'flower', pos: 'on'},
  {item: 'frog', base: 'tree', pos: 'under'},
  {item: 'bird', base: 'rock', pos: 'on'},
  {item: 'butterfly', base: 'tree', pos: 'under'},
  {item: 'bug', base: 'tree', pos: 'on'},
];

/* ---------- Unit 3: My family ---------- */
export const family: Word[] = [
  {en: 'sister', vi: 'chị / em gái', pic: '👧'},
  {en: 'brother', vi: 'anh / em trai', pic: '👦'},
  {en: 'mother', vi: 'mẹ', pic: '👩'},
  {en: 'father', vi: 'bố', pic: '👨'},
  {en: 'parents', vi: 'bố mẹ', pic: '👫'},
  {en: 'grandmother', vi: 'bà', pic: '👵'},
  {en: 'grandfather', vi: 'ông', pic: '👴'},
];

export const adjectives: Word[] = [
  {en: 'young', vi: 'trẻ', pic: '👶'},
  {en: 'old', vi: 'già', pic: '👴'},
  {en: 'tall', vi: 'cao', pic: '🦒'},
  {en: 'short', vi: 'thấp', pic: '🐧'},
  {en: 'big', vi: 'to', pic: '🐘'},
  {en: 'small', vi: 'nhỏ', pic: '🐭'},
];

/** Cặp trái nghĩa để hỏi "Which one is ...?" */
export const adjectivePairs: [string, string][] = [
  ['young', 'old'],
  ['tall', 'short'],
  ['big', 'small'],
];

/** Người trong gia đình: he/she, câu trả lời "He's my grandpa." theo đề cương. */
export const whoIs: {pic: string; he: boolean; say: string}[] = [
  {pic: '👧', he: false, say: 'sister'},
  {pic: '👦', he: true, say: 'brother'},
  {pic: '👩', he: false, say: 'mother'},
  {pic: '👨', he: true, say: 'father'},
  {pic: '👵', he: false, say: 'grandma'},
  {pic: '👴', he: true, say: 'grandpa'},
];

/* ---------- Unit 4: My house ---------- */
export const rooms: Word[] = [
  {en: 'a living room', vi: 'phòng khách', pic: '🛋️📺'},
  {en: 'a dining room', vi: 'phòng ăn', pic: '🍽️'},
  {en: 'a bedroom', vi: 'phòng ngủ', pic: '🛏️'},
  {en: 'a kitchen', vi: 'nhà bếp', pic: '🍳'},
  {en: 'a bathroom', vi: 'phòng tắm', pic: '🛁'},
];

export const houseThings: Word[] = [
  {en: 'a lamp', vi: 'cái đèn', pic: '💡'},
  {en: 'a sofa', vi: 'ghế sofa', pic: '🛋️'},
  {en: 'a TV', vi: 'ti vi', pic: '📺'},
  {en: 'a bed', vi: 'cái giường', pic: '🛏️'},
  {en: 'a chair', vi: 'cái ghế', pic: '🪑'},
  {en: 'a clock', vi: 'đồng hồ', pic: '🕒'},
];

export const actions: Word[] = [
  {en: 'sleeping', vi: 'đang ngủ', pic: '😴'},
  {en: 'cleaning', vi: 'đang dọn dẹp', pic: '🧹'},
  {en: 'cooking', vi: 'đang nấu ăn', pic: '🧑‍🍳'},
  {en: 'taking a bath', vi: 'đang tắm', pic: '🛀'},
  {en: 'eating', vi: 'đang ăn', pic: '😋'},
  {en: 'watching TV', vi: 'đang xem TV', pic: '📺'},
];

/** Ai đang ở phòng nào, làm gì (giống thẻ tranh trong phần Speaking). */
export const doings: {he: boolean; room: string; action: string}[] = [
  {he: true, room: 'bedroom', action: 'sleeping'},
  {he: false, room: 'kitchen', action: 'cooking'},
  {he: true, room: 'bathroom', action: 'taking a bath'},
  {he: false, room: 'dining room', action: 'eating'},
  {he: true, room: 'living room', action: 'watching TV'},
  {he: false, room: 'living room', action: 'cleaning'},
];

/** Đồ vật trong mỗi phòng, cho câu hỏi "Is there a ... in the ...?" */
export const roomContents: Record<string, string[]> = {
  'living room': ['sofa', 'TV', 'lamp', 'clock'],
  bedroom: ['bed', 'lamp', 'clock'],
  'dining room': ['chair', 'clock'],
  kitchen: ['chair'],
  bathroom: [],
};

/* ---------- Phonics ---------- */
export const phonics: {pair: [string, string]; words: {w: string; s: string; pic?: string}[]}[] = [
  {
    pair: ['p', 'b'],
    words: [
      {w: 'pen', s: 'p', pic: '🖊️'},
      {w: 'paint', s: 'p', pic: '🎨'},
      {w: 'map', s: 'p', pic: '🗺️'},
      {w: 'top', s: 'p'},
      {w: 'happy', s: 'p', pic: '😊'},
      {w: 'book', s: 'b', pic: '📕'},
      {w: 'ball', s: 'b', pic: '⚽'},
      {w: 'robot', s: 'b', pic: '🤖'},
      {w: 'rainbow', s: 'b', pic: '🌈'},
    ],
  },
  {
    pair: ['t', 'd'],
    words: [
      {w: 'ten', s: 't', pic: '🔟'},
      {w: 'table', s: 't'},
      {w: 'sit', s: 't'},
      {w: 'goat', s: 't', pic: '🐐'},
      {w: 'fourteen', s: 't'},
      {w: 'desk', s: 'd'},
      {w: 'door', s: 'd', pic: '🚪'},
      {w: 'board', s: 'd'},
      {w: 'sad', s: 'd', pic: '😢'},
      {w: 'noodles', s: 'd', pic: '🍜'},
    ],
  },
  {
    pair: ['s', 'z'],
    words: [
      {w: 'sun', s: 's', pic: '☀️'},
      {w: 'sky', s: 's', pic: '🌤️'},
      {w: 'grass', s: 's', pic: '🌱'},
      {w: 'classroom', s: 's', pic: '🏫'},
      {w: 'eraser', s: 's'},
      {w: 'zebra', s: 'z', pic: '🦓'},
      {w: 'zero', s: 'z', pic: '0️⃣'},
      {w: 'quiz', s: 'z', pic: '❓'},
      {w: 'lizard', s: 'z', pic: '🦎'},
      {w: 'puzzle', s: 'z', pic: '🧩'},
    ],
  },
  {
    pair: ['m', 'n'],
    words: [
      {w: 'mountain', s: 'm', pic: '⛰️'},
      {w: 'moon', s: 'm', pic: '🌙'},
      {w: 'arm', s: 'm', pic: '💪'},
      {w: 'bedroom', s: 'm', pic: '🛏️'},
      {w: 'mommy', s: 'm', pic: '👩'},
      {w: 'nest', s: 'n', pic: '🪺'},
      {w: 'nose', s: 'n', pic: '👃'},
      {w: 'lion', s: 'n', pic: '🦁'},
      {w: 'ocean', s: 'n', pic: '🌊'},
      {w: 'rainbow', s: 'n', pic: '🌈'},
    ],
  },
  {
    pair: ['f', 'v'],
    words: [
      {w: 'family', s: 'f', pic: '👨‍👩‍👧'},
      {w: 'farm', s: 'f', pic: '🚜'},
      {w: 'leaf', s: 'f', pic: '🍃'},
      {w: 'father', s: 'f', pic: '👨'},
      {w: 'muffin', s: 'f', pic: '🧁'},
      {w: 'van', s: 'v', pic: '🚐'},
      {w: 'visit', s: 'v'},
      {w: 'love', s: 'v', pic: '❤️'},
      {w: 'have', s: 'v'},
      {w: 'river', s: 'v', pic: '🏞️'},
    ],
  },
  {
    pair: ['g', 'l'],
    words: [
      {w: 'girl', s: 'g', pic: '👧'},
      {w: 'goat', s: 'g', pic: '🐐'},
      {w: 'egg', s: 'g', pic: '🥚'},
      {w: 'big', s: 'g', pic: '🐘'},
      {w: 'kangaroo', s: 'g', pic: '🦘'},
      {w: 'lion', s: 'l', pic: '🦁'},
      {w: 'lemon', s: 'l', pic: '🍋'},
      {w: 'pencil', s: 'l', pic: '✏️'},
      {w: 'small', s: 'l', pic: '🐭'},
      {w: 'balloon', s: 'l', pic: '🎈'},
    ],
  },
];

/* ---------- Science: The world of plants ---------- */
export const plants: Word[] = [
  {en: 'a rose', vi: 'hoa hồng', pic: '🌹'},
  {en: 'a sunflower', vi: 'hoa hướng dương', pic: '🌻'},
  {en: 'an apple tree', vi: 'cây táo', pic: '🌳🍎'},
  {en: 'a mango tree', vi: 'cây xoài', pic: '🌳🥭'},
];

export type PlantPart = 'flower' | 'leaf' | 'fruit' | 'stem' | 'root';
export const plantParts: (Word & {part: PlantPart})[] = [
  {en: 'a flower', vi: 'bông hoa', part: 'flower'},
  {en: 'a leaf', vi: 'chiếc lá', part: 'leaf'},
  {en: 'a fruit', vi: 'quả', part: 'fruit'},
  {en: 'a stem', vi: 'thân cây', part: 'stem'},
  {en: 'a root', vi: 'rễ cây', part: 'root'},
];

export const plantNeeds: Word[] = [
  {en: 'air', vi: 'không khí', pic: '💨'},
  {en: 'sunlight', vi: 'ánh nắng', pic: '☀️'},
  {en: 'water', vi: 'nước', pic: '💧'},
  {en: 'soil', vi: 'đất', pic: '🪴'},
];
export const notNeeds: Word[] = [
  {en: 'candy', vi: 'kẹo', pic: '🍬'},
  {en: 'toys', vi: 'đồ chơi', pic: '🧸'},
  {en: 'a TV', vi: 'ti vi', pic: '📺'},
  {en: 'shoes', vi: 'giày', pic: '👟'},
];

/* ---------- Speaking ---------- */
export type Card = {pic?: string; img?: string; alt?: string; lines: {q: string; a: string}[]};
export const speaking: {title: string; cards: Card[]}[] = [
  {
    title: 'Part I · Chào hỏi và câu hỏi về con',
    cards: [
      {pic: '🙋', lines: [{q: 'What’s your name?', a: 'My name’s …'}]},
      {pic: '🎂', lines: [{q: 'How old are you?', a: 'I’m six years old.'}]},
      {pic: '🎨', lines: [{q: 'What color do you like?', a: 'I like red.'}]},
      {pic: '👨‍👩‍👦', lines: [{q: 'How many people are there in your family?', a: 'Three.'}]},
    ],
  },
  {
    title: 'Part II · Tranh phòng khách',
    cards: [
      {
        img: img('scene.jpg'),
        alt: 'Tranh phòng khách trong đề',
        lines: [
          {q: 'Here is the clock. Where is the TV?', a: 'Here it is. (con chỉ vào ti vi)'},
          {q: 'Where is the sofa?', a: 'Here it is. (con chỉ vào ghế sofa)'},
          {q: 'Which is the lamp?', a: 'This is the lamp. (con chỉ vào cây đèn)'},
          {q: 'I’m putting the chair next to the sofa. Now, you put the lamp on the table.', a: 'The lamp is on the table. (con đặt cây đèn lên bàn)'},
        ],
      },
    ],
  },
  {
    title: 'Part III · Thẻ tranh',
    cards: [
      {
        pic: '👦😴🛏️',
        img: photo.bedroom,
        alt: 'Bạn nhỏ đang ngủ trên giường',
        lines: [
          {q: 'Where is he?', a: 'He’s in the bedroom.'},
          {q: 'What’s he doing?', a: 'He’s sleeping.'},
        ],
      },
      {
        pic: '👩🍳',
        img: photo.kitchen,
        alt: 'Mẹ đang nấu ăn trong bếp',
        lines: [
          {q: 'Where is she?', a: 'She’s in the kitchen.'},
          {q: 'What’s she doing?', a: 'She’s cooking.'},
        ],
      },
      {
        pic: '🛋️📺💡',
        img: photo.livingRoom,
        alt: 'Phòng khách có ghế sofa và ti vi',
        lines: [
          {q: 'What is it?', a: 'It’s the living room.'},
          {q: 'Is there a TV in the living room?', a: 'Yes, there is.'},
          {q: 'Is there a bed in the living room?', a: 'No, there isn’t.'},
        ],
      },
      {
        pic: '👨‍👩‍👧‍👦',
        img: photo.family,
        alt: 'Gia đình bốn người',
        lines: [
          {q: 'How many people are there?', a: 'There are four people.'},
          {q: 'Who’s he?', a: 'He’s the father.'},
          {q: 'Who’s she?', a: 'She’s the mother.'},
        ],
      },
    ],
  },
];
