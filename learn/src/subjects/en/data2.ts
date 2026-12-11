/**
 * Từ vựng học kỳ II theo Our World 1 (National Geographic Learning, bản tiếng Anh Mỹ), Unit 5–9.
 * Danh sách từ theo bảng scope and sequence công khai của NGL; câu ví dụ và bài đọc do mình tự viết.
 */
import type {Card, Word} from './data';

/** pl: danh từ luôn số nhiều (shoes, pants…) → "They're …", "these/those". */
export type Thing = Word & {pl?: boolean};

/* ---------- Unit 5: Cool Clothes ---------- */
export const clothes: Thing[] = [
  {en: 'a dress', vi: 'váy liền', pic: '👗'},
  {en: 'gloves', vi: 'găng tay', pic: '🧤', pl: true},
  {en: 'a hat', vi: 'mũ', pic: '👒'},
  {en: 'a jacket', vi: 'áo khoác', pic: '🧥'},
  {en: 'a shirt', vi: 'áo sơ mi', pic: '👔'},
  {en: 'shoes', vi: 'giày', pic: '👟', pl: true},
  {en: 'a skirt', vi: 'chân váy'},
  {en: 'socks', vi: 'tất', pic: '🧦', pl: true},
  {en: 'pants', vi: 'quần dài', pic: '👖', pl: true},
  {en: 'a T-shirt', vi: 'áo phông', pic: '👕'},
  {en: 'a shelf', vi: 'cái giá, kệ'},
  {en: 'a closet', vi: 'tủ quần áo'},
];

/* ---------- Unit 6: My Toys ---------- */
export const toys: Thing[] = [
  {en: 'a ball', vi: 'quả bóng', pic: '⚽'},
  {en: 'a bike', vi: 'xe đạp', pic: '🚲'},
  {en: 'a car', vi: 'ô tô', pic: '🚗'},
  {en: 'a drum', vi: 'cái trống', pic: '🥁'},
  {en: 'a game', vi: 'trò chơi điện tử', pic: '🎮'},
  {en: 'a kite', vi: 'cái diều', pic: '🪁'},
  {en: 'a truck', vi: 'xe tải', pic: '🚚'},
  {en: 'a puppet', vi: 'con rối'},
  {en: 'a top', vi: 'con quay'},
  {en: 'a train', vi: 'tàu hỏa', pic: '🚂'},
  {en: 'a board game', vi: 'cờ, trò chơi trên bàn', pic: '🎲'},
  {en: 'a doll', vi: 'búp bê', pic: '🪆'},
  {en: 'a puzzle', vi: 'tranh ghép hình', pic: '🧩'},
  {en: 'a robot', vi: 'người máy', pic: '🤖'},
  {en: 'a teddy bear', vi: 'gấu bông', pic: '🧸'},
];

/* ---------- Unit 7: My Body ---------- */
export const body: Thing[] = [
  {en: 'arm', vi: 'cánh tay', pic: '💪'},
  {en: 'ear', vi: 'tai', pic: '👂'},
  {en: 'eye', vi: 'mắt', pic: '👁️'},
  {en: 'foot', vi: 'bàn chân (một)', pic: '🦶'},
  {en: 'feet', vi: 'bàn chân (hai)', pl: true},
  {en: 'hair', vi: 'tóc', pic: '💇'},
  {en: 'hand', vi: 'bàn tay', pic: '✋'},
  {en: 'head', vi: 'cái đầu'},
  {en: 'leg', vi: 'chân', pic: '🦵'},
  {en: 'mouth', vi: 'miệng', pic: '👄'},
  {en: 'neck', vi: 'cổ'},
  {en: 'nose', vi: 'mũi', pic: '👃'},
];
export const moves: Word[] = [
  {en: 'jump', vi: 'nhảy', pic: '🤸'},
  {en: 'run', vi: 'chạy', pic: '🏃'},
  {en: 'walk', vi: 'đi bộ', pic: '🚶'},
  {en: 'swim', vi: 'bơi', pic: '🏊'},
  {en: 'climb', vi: 'leo trèo', pic: '🧗'},
];
export const bodyAdj: Word[] = [
  {en: 'long', vi: 'dài'},
  {en: 'strong', vi: 'khỏe'},
];

/* ---------- Unit 8: I Like Food ---------- */
export const food: Thing[] = [
  {en: 'an apple', vi: 'quả táo', pic: '🍎'},
  {en: 'a banana', vi: 'quả chuối', pic: '🍌'},
  {en: 'a cookie', vi: 'bánh quy', pic: '🍪'},
  {en: 'chicken', vi: 'thịt gà', pic: '🍗'},
  {en: 'an egg', vi: 'quả trứng', pic: '🥚'},
  {en: 'fish', vi: 'cá (món ăn)', pic: '🐟'},
  {en: 'an orange', vi: 'quả cam', pic: '🍊'},
  {en: 'pizza', vi: 'bánh pizza', pic: '🍕'},
  {en: 'rice', vi: 'cơm', pic: '🍚'},
  {en: 'salad', vi: 'rau trộn', pic: '🥗'},
  {en: 'a sandwich', vi: 'bánh mì kẹp', pic: '🥪'},
  {en: 'soup', vi: 'canh, súp', pic: '🍲'},
];
export const drinks: Thing[] = [
  {en: 'lemonade', vi: 'nước chanh', pic: '🍋'},
  {en: 'milk', vi: 'sữa', pic: '🥛'},
  {en: 'orange juice', vi: 'nước cam', pic: '🧃'},
  {en: 'tea', vi: 'trà', pic: '🍵'},
  {en: 'water', vi: 'nước', pic: '💧'},
];

/* ---------- Unit 9: Animal Friends ---------- */
export const animals: Thing[] = [
  {en: 'a cat', vi: 'con mèo', pic: '🐈'},
  {en: 'a chicken', vi: 'con gà', pic: '🐔'},
  {en: 'a cow', vi: 'con bò', pic: '🐄'},
  {en: 'a dog', vi: 'con chó', pic: '🐕'},
  {en: 'a donkey', vi: 'con lừa'},
  {en: 'a duck', vi: 'con vịt', pic: '🦆'},
  {en: 'a frog', vi: 'con ếch', pic: '🐸'},
  {en: 'a goat', vi: 'con dê', pic: '🐐'},
  {en: 'a horse', vi: 'con ngựa', pic: '🐎'},
  {en: 'a rabbit', vi: 'con thỏ', pic: '🐇'},
  {en: 'a sheep', vi: 'con cừu', pic: '🐑'},
  {en: 'a turtle', vi: 'con rùa', pic: '🐢'},
];
export const animalActions: Word[] = [
  {en: 'climb', vi: 'leo trèo', pic: '🧗'},
  {en: 'crawl', vi: 'bò', pic: '🐛'},
  {en: 'fly', vi: 'bay', pic: '🕊️'},
  {en: 'see', vi: 'nhìn thấy', pic: '👀'},
  {en: 'swim', vi: 'bơi', pic: '🏊'},
];

/** Con vật làm được gì (dùng cho "Can a … …?" và "They're …ing"). Chỉ ghi những điều đúng, rõ với trẻ. */
export const animalCan: Record<string, {yes: string[]; no: string[]}> = {
  duck: {yes: ['swim', 'fly', 'walk'], no: ['climb']},
  frog: {yes: ['jump', 'swim'], no: ['fly']},
  horse: {yes: ['run', 'walk'], no: ['fly', 'climb']},
  rabbit: {yes: ['jump', 'run'], no: ['fly']},
  turtle: {yes: ['swim', 'crawl', 'walk'], no: ['fly', 'jump']},
  cat: {yes: ['climb', 'run', 'jump'], no: ['fly']},
  dog: {yes: ['run', 'swim', 'jump'], no: ['fly']},
  goat: {yes: ['climb', 'jump', 'run'], no: ['fly']},
  cow: {yes: ['walk', 'run'], no: ['fly', 'climb']},
  chicken: {yes: ['walk', 'run'], no: []},
  sheep: {yes: ['walk', 'run'], no: ['fly']},
};

/** -ing đúng chính tả: run → running, swim → swimming, ride → riding. */
export const ing = (v: string) => (/^(run|swim|sit|get)$/.test(v) ? v + v.slice(-1) + 'ing' : v.endsWith('e') && v !== 'see' ? v.slice(0, -1) + 'ing' : v + 'ing');

export const PERSON = {he: '👦', she: '👧'} as const;

/* ---------- Luyện nói học kỳ II (câu mẫu tự viết theo chủ đề Unit 5–9) ---------- */
export const speaking2: {title: string; cards: Card[]}[] = [
  {
    title: 'Part I · Câu hỏi về con',
    cards: [
      {pic: '🙋', lines: [{q: 'What’s your name?', a: 'My name’s …'}]},
      {pic: '🧸', lines: [{q: 'What’s your favorite toy?', a: 'My favorite toy is my teddy bear.'}]},
      {pic: '🍌', lines: [{q: 'What do you like to eat?', a: 'I like bananas.'}]},
      {pic: '👕', lines: [{q: 'What are you wearing today?', a: 'I’m wearing a T-shirt and pants.'}]},
      {pic: '🏊', lines: [{q: 'Can you swim?', a: 'Yes, I can. / No, I can’t.'}]},
    ],
  },
  {
    title: 'Part II · Chỉ vào hình',
    cards: [
      {pic: '🪁 🚗 🤖', lines: [{q: 'Point to the kite.', a: 'Here it is. (con chỉ vào cái diều)'}]},
      {pic: '🦆 🐸 🐄', lines: [{q: 'Which animal can fly?', a: 'The duck. (con chỉ vào con vịt)'}]},
      {pic: '🍎 ⚽ 🧦', lines: [{q: 'Show me something you can eat.', a: 'The apple. (con chỉ vào quả táo)'}]},
    ],
  },
  {
    title: 'Part III · Thẻ tranh',
    cards: [
      {pic: '👧👗', lines: [{q: 'What’s she wearing?', a: 'She’s wearing a dress.'}, {q: 'Is she wearing a hat?', a: 'No, she isn’t.'}]},
      {pic: '👦💭🪁', lines: [{q: 'What does he want?', a: 'He wants a kite.'}]},
      {pic: '🦆🦆🌊', lines: [{q: 'What are they?', a: 'They’re ducks.'}, {q: 'What are they doing?', a: 'They’re swimming.'}]},
      {pic: '👧🍎😋', lines: [{q: 'Does she like apples?', a: 'Yes, she does.'}, {q: 'What’s this?', a: 'It’s an apple.'}]},
      {pic: '🐸', lines: [{q: 'Can a frog jump?', a: 'Yes, it can.'}, {q: 'Can a frog fly?', a: 'No, it can’t.'}]},
    ],
  },
];
