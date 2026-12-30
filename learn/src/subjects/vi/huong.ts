/**
 * 5 đề luyện vòng thi Hương sân chơi Trạng Nguyên Tiếng Việt lớp 1. Mọi câu do trang TỰ SOẠN, không chép đề của Ban Tổ chức
 * (ca dao, tục ngữ là của dân gian). Theo cấu trúc được công bố: 30 câu, 30 phút, 300 điểm, 6 loại câu, không có câu nghe,
 * kiến thức không quá tuần 17. Mọi tiếng đều dùng âm, vần đã học tới bài 83 (kiểm ở check.ts).
 * Độ khó theo các đề đã công bố: đáp án sai cùng vần hoặc gần giống đáp án đúng, và KHÔNG kèm hình cạnh chữ của đáp án (bé nhìn hình là
 * chọn được, khỏi đọc). Tranh chỉ nằm ở đề bài, ở cột trái câu nối tranh, hoặc chính là đáp án.
 * Khóa ôn tập theo vị trí câu trong đề: sửa một câu thì giữ nguyên chỗ của nó.
 */
import type {Art, ArtBg, Input, Question, Visual} from '../../engine/types';
import {choices, picText, shuffle} from '../../engine/util';

type Make = () => Question;
/** t: chữ hiện trong khung; pic: một biểu tượng; art: tranh "nền: vật x y cỡ, …"; read: bài đọc [tên bài, nội dung]; why: lời giải ngắn khi xem lại. */
type More = {t?: string; pic?: string; art?: string; read?: [string, string]; why?: string};

const drawn = (s: string): Art => {
  const [bg, list] = s.split(': ');
  const items = list.split(', ').map((it) => {
    const [pic, x, y, size] = it.split(' ');
    return {pic, x: +x, y: +y, size: +size};
  });
  return {bg: bg as ArtBg, items};
};
function visual({t, pic, art, read}: More): Visual {
  const a = art ? drawn(art) : undefined;
  if (read) return {kind: 'passage', title: read[0], text: read[1], ...(a ? {art: a} : {})};
  t = t?.replace('…', '[...]');
  if (a) return {kind: 'art', art: a, ...(t ? {text: t} : {})};
  if (t) return {kind: 'text', text: t};
  return pic ? {kind: 'pics', items: [pic]} : {kind: 'none'};
}
const base = (ask: string, hint: string, m: More) => ({ask, hint, visual: visual(m), lang: 'vi' as const, ...(m.why ? {reply: m.why} : {})});
const asked = (ask: string, hint: string, input: Input, m: More = {}): Question => ({...base(ask, hint, m), options: [], answer: -1, input});
/** Chọn một đáp án. */
const one = (ask: string, right: string, wrong: string[], m: More = {}): Make => () => {
  const {items, answer} = choices(right, wrong, 4, (x) => x);
  return {...base(ask, 'Chọn một đáp án đúng', m), options: items.map(picText), answer};
};
/** Chọn bức tranh hợp với câu văn. */
const scenes = (t: string, right: string, wrong: string[]): Make => () => {
  const {items, answer} = choices(right, wrong, 4, (x) => x);
  return {...base('Tranh nào hợp với câu văn này?', 'Chọn một bức tranh', {t}), options: items.map((x) => ({art: drawn(x)})), answer};
};
/** Chọn nhiều đáp án. */
const many = (ask: string, right: string[], wrong: string[], m: More = {}): Make => () =>
  asked(ask, 'Có nhiều đáp án đúng, con chọn cho đủ', {kind: 'multi', opts: shuffle([...right, ...wrong]), right, answer: right.join(', ')}, m);
/** Ghép cặp. */
const pairs = (ask: string, list: [string, string][], m: More = {}): Make => () => {
  const all = shuffle(list);
  return asked(ask, 'Kéo từ ô bên trái sang ô bên phải để nối, hoặc chạm lần lượt hai ô', {
    kind: 'match',
    left: all.map(([l]) => picText(l)),
    right: all.map(([, r]) => r),
    show: shuffle(all.map((_, i) => i)),
    answer: list.map(([l, r]) => `${l} – ${r.replace(/\.$/, '')}`).join('; '),
  }, m);
};
/** Xếp thứ tự: các ô cách nhau bằng dấu |. */
const order = (ask: string, tokens: string, join = ' ', m: More = {}): Make => () => asked(ask, 'Kéo hoặc chạm các ô theo thứ tự đúng', {kind: 'order', tokens: tokens.split('|'), join}, m);
/** Xếp các hình theo bảng chữ cái: chỉ hiện hình, bé tự nhớ tên gọi. */
const abc = (tokens: string): Make => () =>
  asked('Xếp các hình theo thứ tự bảng chữ cái.', 'Nhìn chữ đầu tiên trong tên gọi của mỗi hình', {kind: 'order', tokens: tokens.split('|'), join: ', ', pics: true});
/** Xếp vào nhóm. */
const group = (ask: string, sets: Record<string, string[]>): Make => () => {
  const names = Object.keys(sets);
  return asked(ask, 'Kéo từng từ vào nhóm của nó, hoặc chạm từ rồi chạm tên nhóm', {
    kind: 'group',
    names,
    items: shuffle(names.flatMap((n, g) => sets[n].map((text) => ({text, g})))),
    answer: names.map((n) => `${n}: ${sets[n].join(', ')}`).join('; '),
  });
};
/** Điền chữ: chỗ trống viết là "_", keys là các phím chữ. */
const fill = (ask: string, line: string, answer: string, keys: string, m: More = {}): Make => () => {
  const [before, after] = line.split('_');
  return asked(ask, 'Bấm các phím chữ để điền', {kind: 'fill', pad: 'abc', keys: keys.split(' '), before, after, answer}, m);
};
/** Chọn từ cho chỗ trống: {đúng/sai/sai}. */
const cloze = (text: string, m: More = {}): Make => () => {
  const parts = text.split(/\{[^}]+\}/);
  const blanks = [...text.matchAll(/\{([^}]+)\}/g)].map((x) => ({opts: shuffle(x[1].split('/')), answer: x[1].split('/')[0]}));
  return asked('Chọn từ viết đúng cho mỗi chỗ trống.', 'Chạm vào ô … để chọn', {kind: 'cloze', parts, blanks, answer: blanks.map((b) => b.answer).join(', ')}, m);
};

const ORDER = 'Xếp các tiếng thành câu đúng.';
const PICWORD = 'Ghép tranh với từ đúng.';
const HALVES = 'Ghép hai vế để được câu đúng.';
const SCENE = 'Câu nào tả đúng bức tranh?';
const LETTERS = 'Điền chữ còn thiếu vào chỗ trống.';
const PROVERB = 'Điền tiếng còn thiếu vào câu tục ngữ.';
const RIDDLE = 'Đố em:';

const DOG: More = {art: 'sân: 🏡 74 136 92, 👧 188 160 66, 🎒 232 160 34, 🌳 288 142 66', read: ['Chú chó Mực', 'Nhà Lan có một chú chó tên là Mực. Lông Mực đen và mượt. Mỗi khi Lan đi học về, Mực vẫy đuôi, chạy ra cổng đón.']};
const TREE: More = {art: 'sân: 🏫 70 132 92, 👦 168 160 64, 💧 208 134 24, 🌱 238 160 44', read: ['Trồng cây', 'Sáng nay, lớp Minh trồng cây. Minh trồng một cây hoa cúc bên cửa lớp. Ngày nào Minh cũng tưới nước cho cây. Ít lâu sau, cây nở hoa vàng tươi.']};
const CAKE: More = {art: 'nhà: 👩 96 148 80, 👧 160 152 66, 🥣 206 158 38, 🧁 246 156 38, 👵 290 152 62', read: ['Làm bánh', 'Chiều nay, mẹ làm bánh. Hà rửa tay sạch rồi giúp mẹ nặn bột. Bánh chín, mùi thơm lan khắp nhà. Hà mời bà cái bánh to nhất.']};
const SEA: More = {art: 'biển: 👨 70 154 66, 👦 130 158 52, 🏰 200 156 56, 🐚 258 158 28, ⛵ 230 100 36', read: ['Đi biển', 'Cuối tuần, bố đưa An ra biển. Nước biển xanh, sóng vỗ rì rào. An xây một lâu đài cát. Chiều về, An nhặt được vỏ ốc trắng tặng mẹ.']};
const TET: More = {art: 'nhà: 👴 100 150 78, 👧 172 154 64, 🍃 136 160 30, 🔥 240 162 40, 🍲 240 134 40', read: ['Tết ở quê', 'Nghỉ Tết, Mai về quê thăm ông bà. Mai cùng ông gói bánh chưng. Ông dạy Mai xếp lá thật khéo. Đêm, cả nhà ngồi bên bếp lửa chờ bánh chín.']};

const RAW: Make[][] = [
  /* ---------- Đề 1 ---------- */
  [
    one('Đâu là tên một con vật?', 'mèo', ['kẹo', 'treo', 'chèo']),
    one('Tên con vật nào có vần "ươm"?', 'bướm', ['muỗi', 'lươn', 'hươu']),
    one('Câu nào chứa tiếng có vần "ăn"?', 'Bà quàng khăn len cho bé.', ['Mẹ mua cân cam ở chợ.', 'Nam lau bảng giúp bạn.', 'Bố đan cho em cái làn.'], {why: 'Tiếng khăn có vần ăn.'}),
    many('Những tiếng nào có vần "an"?', ['bàn', 'nhãn'], ['bảng', 'khăn', 'cân']),
    pairs(PICWORD, [['🐝', 'con ong'], ['🐜', 'con kiến'], ['🦋', 'con bướm'], ['🐌', 'con ốc sên']]),
    order(ORDER, 'Mẹ|nấu|cơm|ở|bếp.', ' ', {art: 'nhà: 👩 120 146 88, 🍳 196 142 56, 🍚 248 140 36'}),
    one('Câu nào có từ viết sai chính tả?', 'Bé ngỉ hè ở quê.', ['Mẹ nghe đài ở bếp.', 'Nghé con đi theo mẹ.', 'Em ngồi trên ghế gỗ.'], {why: 'Viết đúng là nghỉ. Viết ngh trước e, ê, i.'}),
    group('Xếp các từ vào nhóm đúng.', {'Con vật': ['mèo', 'trâu', 'gà'], 'Đồ dùng': ['ghế', 'giường', 'đồng hồ']}),
    one(RIDDLE, 'gà trống', ['gà mái', 'gà con', 'vịt bầu'], {t: 'Con gì mào đỏ, gáy ò ó o, gọi bé dậy đi học?'}),
    fill(LETTERS, 'con _é', 'ngh', 'ng ngh g gh', {pic: '🐃', why: 'Viết ngh trước e, ê, i: con nghé.'}),
    one(SCENE, 'Bạn nhỏ đang bơi trong bể.', ['Bạn nhỏ đang bơi trên sông.', 'Bạn nhỏ đang nằm bên bể.', 'Hai bạn nhỏ đang bơi trong bể.'], {art: 'bể: 🏊 160 140 84'}),
    pairs(HALVES, [['Con mèo', 'rình bắt chuột.'], ['Con ong', 'hút mật hoa.'], ['Con gà trống', 'gáy vang xóm.'], ['Con trâu', 'kéo cày trên ruộng.']]),
    many('Những từ nào hợp với chỗ trống?', ['kể', 'đọc'], ['nấu', 'may', 'quét'], {t: 'Bà … chuyện cho bé nghe.', art: 'nhà: 👵 120 148 84, 📖 170 152 44, 👧 224 150 70'}),
    many('Những từ nào chỉ người trong gia đình?', ['bà', 'bố', 'mẹ'], ['cô giáo', 'bác sĩ']),
    order('Xếp các chữ thành tên loài hoa trong tranh.', 'h|ồ|n|g', '', {pic: '🌹'}),
    cloze('Mùa hè, trời {nắng/lắng/nắn} to. Bé và bố ra {biển/biểu/điển} tắm mát.', {art: 'biển: ⛱️ 70 152 84, 👨 150 156 64, 👦 206 158 50, ⛵ 262 104 40'}),
    one('Từ nào khác nhóm với các từ còn lại?', 'bút chì', ['cam', 'chuối', 'xoài'], {why: 'Cam, chuối, xoài là quả. Bút chì là đồ dùng học tập.'}),
    one('Từ nào có nghĩa ngược với "cao"?', 'thấp', ['to', 'dài', 'gầy'], {pic: '🦒'}),
    pairs('Ghép con vật với nơi nó ở.', [['cá', 'bể nước'], ['chim', 'tổ trên cây'], ['gà', 'chuồng'], ['hổ', 'rừng sâu']]),
    abc('🐄 bò|🐔 gà|🐱 mèo|🐘 voi'),
    one('Mực đón Lan ở đâu?', 'ở cổng', ['ở bếp', 'ở lớp', 'ở sân trường'], DOG),
    one('Lông của Mực có màu gì?', 'màu đen', ['màu vàng', 'màu trắng', 'màu nâu'], DOG),
    one('Tiếng nào không có vần "ôi"?', 'ngói', ['gối', 'dỗi', 'môi'], {why: 'Tiếng ngói có vần oi.'}),
    fill(PROVERB, 'Có công mài sắt, có ngày nên _.', 'kim', 'k i m a n c', {pic: '🧵'}),
    scenes('Đàn vịt bơi trên sông.', 'sông: 🦆 90 162 44, 🦆 160 168 44, 🦆 230 160 44', ['sông: 🦢 90 162 48, 🦢 160 168 48, 🦢 230 160 48', 'sân: 🦆 90 156 44, 🦆 160 162 44, 🦆 230 156 44', 'sông: ⛵ 90 162 48, ⛵ 160 168 48, ⛵ 230 160 48']),
    many('Những từ nào viết sai chính tả?', ['con kò', 'gế gỗ'], ['kẹo dừa', 'nghe đài', 'ghi bài'], {why: 'Viết đúng là con cò, ghế gỗ.'}),
    group('Xếp các tiếng vào nhóm có vần đúng.', {'vần ang': ['làng', 'bảng', 'vàng'], 'vần anh': ['bánh', 'tranh', 'xanh']}),
    order(ORDER, 'Trên|cành|cây,|chim|hót|líu|lo.', ' ', {art: 'sân: 🌳 160 156 130, 🐦 128 86 30, 🐦 192 74 30, 🎵 222 52 24, 🎶 92 60 24'}),
    cloze('Nhà bà có {vườn/vường/vương} rau xanh. Sáng sớm, bà {tưới/tười/tuối} nước cho rau mau {lớn/nớn/lón}.', {art: 'sân: 🏡 54 134 72, 👵 126 156 66, 💧 168 138 24, 🥬 196 158 38, 🥬 236 158 38, 🥬 276 158 38'}),
    one(RIDDLE, 'mít', ['dứa', 'bưởi', 'chôm chôm'], {t: 'Quả gì vỏ có gai, múi vàng, mùi thơm nức cả nhà?'}),
  ],
  /* ---------- Đề 2 ---------- */
  [
    one('Đâu là tên một loại quả?', 'nho', ['kho', 'to', 'cho']),
    one('Tên con vật nào có vần "uôt"?', 'chuột', ['chuồn chuồn', 'muỗi', 'ruồi']),
    one('Câu nào chứa tiếng có vần "ương"?', 'Em tưới cây ở vườn trường.', ['Bé mượn bạn cái thước.', 'Bà mua con lươn to.', 'Chuông reo, em vào lớp.'], {why: 'Tiếng trường có vần ương.'}),
    many('Những tiếng nào có vần "iêng"?', ['chiêng', 'miệng', 'riêng'], ['kiến', 'chiều']),
    pairs(PICWORD, [['✏️', 'bút chì'], ['🎒', 'cặp sách'], ['📏', 'thước kẻ'], ['✂️', 'cái kéo']]),
    order(ORDER, 'Cô|giáo|dạy|em|viết|chữ.', ' ', {art: 'lớp: 👩‍🏫 60 160 88, 👧 218 166 56, ✏️ 254 160 28'}),
    one('Câu nào có từ viết sai chính tả?', 'Em đánh dăng buổi sáng.', ['Mẹ rửa rau ở bếp.', 'Bố dắt xe ra cổng.', 'Bà giặt áo cho bé.'], {why: 'Viết đúng là đánh răng.'}),
    group('Xếp các từ vào nhóm đúng.', {Quả: ['xoài', 'nho', 'chuối'], Hoa: ['hướng dương', 'cúc', 'sen']}),
    one(RIDDLE, 'cây tre', ['cây mía', 'cây cau', 'cây dừa'], {t: 'Cây gì thân thẳng có đốt, măng non mọc quanh gốc, làm luỹ xanh đầu làng?'}),
    fill(LETTERS, 'cái _ế', 'gh', 'g gh ng ngh', {pic: '🪑', why: 'Viết gh trước e, ê, i: cái ghế.'}),
    one(SCENE, 'Bạn nhỏ đang đi xe đạp.', ['Bạn nhỏ đang đi xe máy.', 'Bạn nhỏ đang dắt xe đạp.', 'Bố đang đưa bạn nhỏ đi học.'], {art: 'sân: 🌳 50 146 80, 🚴 170 160 92, 🌳 284 144 64'}),
    pairs(HALVES, [['Cô giáo', 'giảng bài cho học sinh.'], ['Bác sĩ', 'khám bệnh cho mọi người.'], ['Chú lái xe', 'đưa khách đi xa.'], ['Bác nông dân', 'cấy lúa trên ruộng.']]),
    many('Những từ nào hợp với chỗ trống?', ['nhảy dây', 'đá cầu'], ['nấu cơm', 'đi ngủ', 'cấy lúa'], {t: 'Giờ ra chơi, các bạn … ở sân trường.', art: 'sân: 🏫 64 134 84, 👧 150 158 56, 👦 206 160 56, 👧 262 158 56'}),
    many('Những từ nào chỉ đồ dùng học tập?', ['bút mực', 'thước kẻ', 'quyển vở'], ['cái nồi', 'cái chổi']),
    order('Xếp các chữ thành tên loại quả trong tranh.', 'd|ừ|a', '', {pic: '🥥'}),
    cloze('Sân {trường/chường/trườn} có cây bàng to. Giờ ra chơi, chúng em ngồi dưới {bóng/bống/vóng} cây đọc sách.', {art: 'sân: 🏫 54 130 72, 🌳 200 150 128, 👧 168 160 44, 📖 200 162 28, 👦 234 160 44'}),
    one('Từ nào khác nhóm với các từ còn lại?', 'xe đạp', ['thuyền', 'ca nô', 'tàu thuỷ'], {why: 'Thuyền, ca nô, tàu thuỷ đi trên nước. Xe đạp đi trên đường.'}),
    one('Từ nào có nghĩa ngược với "trắng"?', 'đen', ['đỏ', 'xanh', 'vàng']),
    pairs('Ghép việc làm với đồ dùng đúng.', [['viết bài', 'bút'], ['cắt giấy', 'kéo'], ['quét nhà', 'chổi'], ['che mưa', 'ô']]),
    abc('🍊 cam|🍉 dưa hấu|🍇 nho|🍎 táo'),
    one('Minh trồng cây gì?', 'cây hoa cúc', ['cây hoa hồng', 'cây hoa sen', 'cây hoa đào'], TREE),
    one('Ít lâu sau, cây của Minh thế nào?', 'nở hoa vàng tươi', ['nở hoa trắng tinh', 'rụng hết lá', 'có nhiều quả'], TREE),
    one('Tiếng nào không có vần "inh"?', 'kênh', ['kính', 'tính', 'đình'], {why: 'Tiếng kênh có vần ênh.'}),
    fill(PROVERB, 'Đi một ngày đàng, học một sàng _.', 'khôn', 'k h ô n o g', {pic: '🚶'}),
    scenes('Hai bạn nhỏ thả diều trên đồng.', 'đồng: 👦 100 160 60, 👧 180 160 60, 🪁 240 66 48', ['đồng: 👦 140 160 60, 🪁 240 66 48', 'biển: 👦 100 160 60, 👧 180 160 60, 🪁 240 66 48', 'đồng: 👦 100 160 60, 👧 180 160 60, 🎈 240 76 48']),
    many('Những từ nào viết sai chính tả?', ['quyển xách', 'con châu'], ['chim sáo', 'trăng tròn', 'xe lửa'], {why: 'Viết đúng là quyển sách, con trâu.'}),
    group('Xếp các tiếng vào nhóm có vần đúng.', {'vần ôn': ['bốn', 'trốn', 'khôn'], 'vần ơn': ['sơn', 'lớn', 'đơn']}),
    order(ORDER, 'Vào|mùa|thu,|lá|bàng|rụng|đầy|sân.', ' ', {art: 'sân: 🌳 90 150 124, 🍂 160 90 26, 🍁 196 118 24, 🍂 140 164 30, 🍁 186 162 28, 🍂 232 164 30, 🍁 276 162 28'}),
    cloze('Em yêu {quê/kê/que} em. Ở đó có dòng {sông/xông/sôn} xanh và cánh {đồng/đòng/đồn} lúa vàng.', {art: 'sông: 🏡 60 124 74, 🌾 130 128 40, 🌾 164 128 40, 🌾 198 126 40, 🌳 272 126 70, ⛵ 170 162 34'}),
    one(RIDDLE, 'xe đạp', ['xe máy', 'ô tô', 'tàu hoả'], {t: 'Xe gì hai bánh, không cần đổ xăng, bé nào cũng thích tập đi?'}),
  ],
  /* ---------- Đề 3 ---------- */
  [
    one('Đâu là tên một đồ vật?', 'chăn', ['nhăn', 'săn', 'lăn']),
    one('Tên quả nào có vần "uôi"?', 'chuối', ['bưởi', 'ổi', 'mít']),
    one('Câu nào chứa tiếng có vần "oan"?', 'Đoàn tàu chạy qua cầu.', ['Ngoài sân có nắng to.', 'Bà luộc khoai cho bé.', 'Bé khoe áo mới.'], {why: 'Tiếng đoàn có vần oan.'}),
    many('Những tiếng nào có vần "ương"?', ['giường', 'gương', 'sương'], ['vườn', 'chuông']),
    pairs(PICWORD, [['🍌', 'quả chuối'], ['🍇', 'quả nho'], ['🍍', 'quả dứa'], ['🍊', 'quả cam']]),
    order(ORDER, 'Bé|giúp|mẹ|nhặt|rau.', ' ', {art: 'nhà: 👩 104 146 84, 👧 224 150 68, 🥬 148 156 36, 🥬 184 158 36'}),
    one('Câu nào có từ viết sai chính tả?', 'Bố chồng cây ở vườn.', ['Mẹ chăm em bé.', 'Em chơi trốn tìm.', 'Trăng tròn như quả bóng.'], {why: 'Viết đúng là trồng cây.'}),
    group('Xếp các từ vào nhóm đúng.', {'Đồ ăn': ['phở', 'cơm', 'bánh mì'], 'Đồ uống': ['sữa', 'nước cam', 'trà']}),
    one(RIDDLE, 'cái ô', ['cái mũ', 'áo mưa', 'cái lều'], {t: 'Cái gì xoè ra che nắng che mưa, trời tạnh thì gập gọn lại?'}),
    fill(LETTERS, 'con _iến', 'k', 'c k g gh', {pic: '🐜', why: 'Viết k trước e, ê, i: con kiến.'}),
    one(SCENE, 'Trời mưa, ngoài sân không có ai.', ['Trời mưa, bé che ô đi học.', 'Trời nắng, ngoài sân không có ai.', 'Trời mưa, gà con chạy trên sân.'], {art: 'mưa: 🏠 80 148 84, 🌳 250 150 90'}),
    pairs(HALVES, [['Khi trời lạnh,', 'em mặc áo ấm.'], ['Khi trời mưa,', 'em che ô.'], ['Khi ăn xong,', 'em súc miệng.'], ['Khi gặp cô giáo,', 'em lễ phép chào.']]),
    many('Những từ nào hợp với chỗ trống?', ['ăn', 'nấu'], ['mặc', 'đọc', 'hát'], {t: 'Buổi tối, cả nhà … cơm.', art: 'nhà: 👨 80 144 64, 👩 134 142 64, 👧 190 146 56, 👦 242 146 56, 🍚 112 164 30, 🍲 162 166 34, 🍚 214 164 30'}),
    many('Những từ nào chỉ thời tiết?', ['nắng', 'mưa', 'gió bão'], ['suối', 'đồi']),
    order('Xếp các chữ thành tên con vật trong tranh.', 'v|ị|t', '', {pic: '🦆'}),
    cloze('Bà {nội/lội/nôi} nấu chè đỗ đen. Cả nhà ngồi {quây/quay/quai} quần ăn chè.', {art: 'nhà: 👵 90 146 76, 🍲 152 160 50, 👦 208 148 60, 👧 260 148 60'}),
    one('Từ nào khác nhóm với các từ còn lại?', 'tủ', ['áo', 'quần', 'váy'], {why: 'Áo, quần, váy để mặc. Tủ để cất đồ.'}),
    one('Từ nào có nghĩa ngược với "vui"?', 'buồn', ['cười', 'đẹp', 'hay'], {pic: '😊'}),
    pairs('Ghép con vật với tiếng kêu của nó.', [['mèo', 'meo meo'], ['vịt', 'cạp cạp'], ['chó', 'gâu gâu'], ['gà con', 'chiếp chiếp']]),
    abc('👕 áo|🪑 ghế|👖 quần|🚲 xe đạp'),
    one('Hà làm gì trước khi giúp mẹ?', 'rửa tay', ['nặn bột', 'mời bà', 'ăn bánh'], CAKE),
    one('Hà mời ai cái bánh to nhất?', 'bà', ['mẹ', 'bố', 'cô giáo'], CAKE),
    one('Tiếng nào không có vần "ăng"?', 'khăn', ['trăng', 'nặng', 'măng'], {why: 'Tiếng khăn có vần ăn.'}),
    fill('Điền tiếng còn thiếu vào câu ca dao.', 'Công _ như núi Thái Sơn', 'cha', 'c h a m ẹ o', {pic: '⛰️'}),
    scenes('Gà mẹ đi cùng đàn gà con.', 'sân: 🐔 90 158 64, 🐥 160 160 34, 🐥 204 164 34, 🐥 248 160 34', ['sân: 🦆 90 158 64, 🐥 160 160 34, 🐥 204 164 34, 🐥 248 160 34', 'sân: 🐔 90 158 64, 🐓 200 160 70', 'sân: 🐥 110 160 34, 🐥 160 164 34, 🐥 210 160 34']),
    many('Những từ nào viết sai chính tả?', ['núa chín', 'cái lón'], ['làn nước', 'con lợn', 'quả nho'], {why: 'Viết đúng là lúa chín, cái nón.'}),
    group('Xếp các tiếng vào nhóm có vần đúng.', {'vần ao': ['sao', 'cháo', 'mào'], 'vần au': ['rau', 'cau', 'tàu']}),
    order(ORDER, 'Cả|nhà|Lan|đi|chơi|công|viên.', ' ', {art: 'sân: 🎡 70 134 100, 👨 158 158 58, 👩 208 158 58, 👧 256 160 48, 🌳 292 134 56'}),
    cloze('Sáng {sớm/xớm/sóm}, ông tập thể {dục/rục/giục} ngoài vườn. Bé cũng {dậy/rậy/giậy} tập cùng ông.', {art: 'sân: 🌳 46 146 84, 👴 136 158 70, 🤸 214 160 62, 🌼 276 160 30'}),
    one(RIDDLE, 'dưa hấu', ['thanh long', 'đu đủ', 'ổi'], {t: 'Quả gì ruột đỏ hạt đen, vỏ xanh, mùa hè ăn rất mát?'}),
  ],
  /* ---------- Đề 4 ---------- */
  [
    one('Đâu là tên một loài hoa?', 'sen', ['khen', 'chen', 'quen']),
    one('Tên đồ vật nào có vần "uông"?', 'chuông', ['gương', 'giường', 'trống']),
    one('Câu nào chứa tiếng có vần "uyên"?', 'Bố chèo thuyền trên sông.', ['Tuần này em đi bơi.', 'Bà vá quần cho bé.', 'Trời có tuyết trắng.'], {why: 'Tiếng thuyền có vần uyên.'}),
    many('Những tiếng nào có vần "ưa"?', ['dưa', 'mưa', 'ngựa'], ['cua', 'mía']),
    pairs(PICWORD, [['☀️', 'mặt trời'], ['🌙', 'mặt trăng'], ['⭐', 'ngôi sao'], ['🌈', 'cầu vồng']]),
    order(ORDER, 'Đàn|bò|gặm|cỏ|trên|đồi.', ' ', {art: 'đồng: 🐄 74 136 60, 🐄 160 158 68, 🐄 250 134 56'}),
    one('Câu nào có từ viết sai chính tả?', 'Mẹ lấu canh cua.', ['Bố lái xe đi làm.', 'Nắng lên, bé ra sân.', 'Em nặn con lợn đất.'], {why: 'Viết đúng là nấu canh.'}),
    group('Xếp các từ vào nhóm đúng.', {'Trên trời': ['mây', 'máy bay', 'mặt trăng'], 'Dưới nước': ['tôm', 'cá', 'cua']}),
    one(RIDDLE, 'cú mèo', ['mèo mướp', 'con dơi', 'chim sẻ'], {t: 'Con gì mắt tròn, ngày ngủ đêm bay, bắt chuột rất tài?'}),
    fill(LETTERS, '_ấu bông', 'g', 'g gh ng ngh', {pic: '🧸', why: 'Chỉ viết gh trước e, ê, i nên ở đây viết g: gấu bông.'}),
    one(SCENE, 'Bé ngủ say bên gấu bông.', ['Bé thức chơi với gấu bông.', 'Bé ngủ say bên mèo con.', 'Mẹ ru bé ngủ.'], {art: 'nhà: 🛌 160 152 116, 🧸 254 156 44, 💤 196 62 34'}),
    pairs(HALVES, [['Mặt trời', 'toả nắng ấm.'], ['Đàn kiến', 'tha mồi về tổ.'], ['Dòng sông', 'chảy ra biển.'], ['Cánh diều', 'bay lượn trên cao.']]),
    many('Những từ nào hợp với chỗ trống?', ['mọc', 'hiện ra'], ['lặn', 'ngủ', 'rụng'], {t: 'Buổi sáng, mặt trời … ở phía đông.', art: 'đồng: 🏡 84 150 78, 🐓 200 160 64'}),
    many('Những con vật nào biết bay?', ['chim én', 'con ong', 'con bướm'], ['con ốc', 'con nhện']),
    order('Xếp các chữ thành tên loại quả trong tranh.', 'n|h|o', '', {pic: '🍇'}),
    cloze('Đêm rằm, {trăng/chăng/trăn} sáng vằng vặc. Bé {rước/dước/ruốc} đèn ông sao.', {art: 'đêm: 🌕 246 62 54, 👧 92 160 64, ⭐ 134 122 34, 👦 186 160 64, 🏮 226 140 34'}),
    one('Từ nào khác nhóm với các từ còn lại?', 'núi cao', ['mưa rào', 'gió bão', 'nắng to'], {why: 'Mưa rào, gió bão, nắng to nói về thời tiết. Núi cao thì không.'}),
    one('Từ nào có nghĩa ngược với "dài"?', 'ngắn', ['cao', 'to', 'nặng'], {pic: '🐍'}),
    pairs('Ghép con vật với điểm nổi bật của nó.', [['con thỏ', 'đôi tai dài'], ['con voi', 'cái vòi dài'], ['con công', 'cái đuôi xoè rộng'], ['con trâu', 'cặp sừng cong']]),
    abc('🐟 cá|🐸 ếch|🐢 rùa|🐰 thỏ'),
    one('An làm gì trước khi nhặt vỏ ốc?', 'xây lâu đài cát', ['về quê', 'tặng quà mẹ', 'câu cá'], SEA),
    one('An tặng mẹ cái gì?', 'vỏ ốc', ['lâu đài cát', 'con cua', 'hòn đá'], SEA),
    one('Tiếng nào không có vần "ươi"?', 'cuối', ['lưới', 'bưởi', 'tươi'], {why: 'Tiếng cuối có vần uôi.'}),
    fill(PROVERB, 'Mau sao thì nắng, vắng sao thì _.', 'mưa', 'm ư a n ă g', {art: 'đêm: 🏠 90 150 70, 🌳 240 150 80'}),
    scenes('Đêm, trăng sáng trên mái nhà.', 'đêm: 🌕 160 62 46, 🏠 160 158 80', ['đêm: 🏠 160 158 80', 'đêm: 🌕 160 62 46, 🌳 160 158 84', 'sân: 🏠 160 158 80']),
    many('Những từ nào viết sai chính tả?', ['dừng cây', 'suối trảy'], ['giọt sương', 'rừng xanh', 'chảy xiết'], {why: 'Viết đúng là rừng cây, suối chảy.'}),
    group('Xếp các tiếng vào nhóm có vần đúng.', {'vần at': ['cát', 'hát', 'mát'], 'vần ac': ['bác', 'lạc', 'nhạc']}),
    order(ORDER, 'Sau|cơn|mưa,|cầu|vồng|hiện|ra.', ' ', {art: 'sân: 🌈 160 136 150, 🏡 50 150 64, 🌳 276 152 76'}),
    cloze('Mùa xuân, cây cối đâm {chồi/trồi/chòi}. Chim én {bay/bai/bây} về. Hoa đào nở {rực/dực/giực} rỡ.', {art: 'sân: 🌳 66 150 104, 🌱 128 162 34, 🐦 140 60 28, 🐦 180 78 28, 🌸 206 160 38, 🌸 246 154 42, 🌸 288 160 38'}),
    one(RIDDLE, 'ngôi sao', ['đom đóm', 'mặt trăng', 'pháo hoa'], {t: 'Cái gì nhỏ xíu, lấp lánh đầy trời đêm, ngày thì trốn đi?'}),
  ],
  /* ---------- Đề 5 ---------- */
  [
    one('Đâu là tên một nghề?', 'nông dân', ['bàn chân', 'cái cân', 'sân gạch']),
    one('Từ nào có vần "oăt"?', 'loắt choắt', ['loạt xoạt', 'ngoan ngoãn', 'khoai lang']),
    one('Câu nào chứa tiếng có vần "uât"?', 'Em xem múa ở nhà hát nghệ thuật.', ['Mùa xuân, cây nảy lộc.', 'Tuyết phủ trắng núi cao.', 'Mẹ luộc khoai cho cả nhà.'], {why: 'Tiếng thuật có vần uât.'}),
    many('Những tiếng nào có vần "uân"?', ['xuân', 'tuần', 'khuân'], ['khuyên', 'tuyết']),
    pairs(PICWORD, [['🥁', 'cái trống'], ['🎈', 'bóng bay'], ['🎁', 'hộp quà'], ['🏮', 'đèn lồng']]),
    order(ORDER, 'Ngày|Tết,|em|được|mặc|áo|mới.', ' ', {art: 'nhà: 🌸 128 60 34, 🌸 158 46 30, 🌸 190 58 34, 👧 130 150 76, 👗 190 152 60, 🧧 240 156 36'}),
    one('Câu nào có từ viết sai chính tả?', 'Chăng sáng khắp sân nhà.', ['Chị chăm chỉ học bài.', 'Trời trong, nắng nhẹ.', 'Trâu gặm cỏ trên đồi.'], {why: 'Viết đúng là trăng sáng.'}),
    group('Xếp các từ vào nhóm đúng.', {'Tính tốt': ['chăm chỉ', 'thật thà', 'lễ phép'], 'Tính chưa tốt': ['lười nhác', 'tham lam', 'dối trá']}),
    one(RIDDLE, 'con rùa', ['con ốc sên', 'con nhím', 'con cua'], {t: 'Con gì chậm chạp, lưng cõng mái nhà tròn, thắng thỏ khi chạy thi?'}),
    fill(LETTERS, '_e nhạc', 'ngh', 'ng ngh g gh', {pic: '🎧', why: 'Viết ngh trước e, ê, i: nghe nhạc.'}),
    one(SCENE, 'Nhà có bố, mẹ và hai con.', ['Nhà có bố, mẹ và một con.', 'Nhà có ông, bà và hai cháu.', 'Nhà có mẹ và ba con.'], {art: 'nhà: 👨 92 154 74, 👩 150 154 74, 👦 204 158 58, 👧 250 158 58'}),
    pairs(HALVES, [['Vì trời rét', 'nên bé mặc áo len.'], ['Vì chăm học', 'nên Nam được cô khen.'], ['Vì dậy muộn', 'nên Hoa đến lớp trễ.'], ['Vì ăn nhiều kẹo', 'nên Tí bị sâu răng.']]),
    many('Những từ nào hợp với chỗ trống?', ['bay', 'lượn'], ['bơi', 'bò', 'chạy'], {t: 'Đàn én … trên bầu trời.', art: 'đồng: 🐦 96 56 32, 🐦 146 78 32, 🐦 190 50 32, 🐦 236 82 32, 🏡 60 146 56'}),
    many('Những từ nào nói về ngày Tết?', ['pháo hoa', 'hoa đào', 'lì xì'], ['đèn ông sao', 'khai giảng'], {why: 'Rước đèn ông sao vào rằm tháng Tám.'}),
    order('Xếp các chữ thành tên đồ vật cô giáo viết chữ lên.', 'b|ả|n|g', '', {art: 'lớp: 👩‍🏫 54 160 88'}),
    cloze('Quê em có {luỹ/nuỹ/lũi} tre xanh, có con {đò/đồ/dò} nhỏ đưa khách qua sông.', {art: 'sông: 🏡 50 126 66, 🌳 250 124 60, 🌳 288 128 66, 🛶 160 166 58'}),
    one('Từ nào khác nhóm với các từ còn lại?', 'cô giáo', ['bố', 'mẹ', 'ông'], {why: 'Bố, mẹ, ông là người trong nhà. Cô giáo dạy ở trường.'}),
    one('Từ nào có nghĩa ngược với "chăm chỉ"?', 'lười biếng', ['cẩn thận', 'thông minh', 'hiền lành']),
    pairs('Ghép hai vế thành câu tục ngữ.', [['Gần mực thì đen,', 'gần đèn thì sáng.'], ['Ăn quả', 'nhớ kẻ trồng cây.'], ['Tốt gỗ', 'hơn tốt nước sơn.'], ['Lá lành', 'đùm lá rách.']]),
    abc('🦀 cua|🐐 dê|🐴 ngựa|🐝 ong|🦆 vịt'),
    one('Mai về quê khi nào?', 'nghỉ Tết', ['nghỉ hè', 'cuối tuần', 'khai giảng'], TET),
    one('Cả nhà ngồi bên bếp lửa để làm gì?', 'chờ bánh chín', ['nấu cơm', 'sưởi ấm', 'kể chuyện'], TET),
    one('Tiếng nào không có vần "iêt"?', 'tiếc', ['viết', 'biết', 'nhiệt'], {why: 'Tiếng tiếc có vần iêc.'}),
    fill(PROVERB, 'Uống nước nhớ _.', 'nguồn', 'n g u ồ ô o', {pic: '🚰'}),
    scenes('Ba con thuyền lướt trên biển.', 'biển: ⛵ 70 110 44, ⛵ 160 122 50, ⛵ 250 108 44', ['biển: ⛵ 100 112 48, ⛵ 220 118 50', 'sông: ⛵ 70 162 44, ⛵ 160 168 50, ⛵ 250 160 44', 'biển: 🐟 70 110 44, 🐟 160 122 50, 🐟 250 108 44']),
    many('Những từ nào viết sai chính tả?', ['bút trì', 'xân chơi'], ['chăm học', 'sách vở', 'xem tranh'], {why: 'Viết đúng là bút chì, sân chơi.'}),
    group('Xếp các tiếng vào nhóm có vần đúng.', {'vần oai': ['khoai', 'xoài', 'ngoài'], 'vần oan': ['ngoan', 'đoàn', 'toán']}),
    order('Xếp các tiếng thành câu ca dao đúng.', 'Bầu|ơi|thương|lấy|bí|cùng'),
    cloze('Hoa {chăm/trăm/chăn} đọc sách. Tuần {nào/lào/nàu} bạn ấy cũng đọc xong một {quyển/cuyển/khuyển} truyện.', {art: 'nhà: 👧 146 150 84, 📖 196 156 44, 📚 258 158 56'}),
    one(RIDDLE, 'hạt gạo', ['hạt ngô', 'hạt đỗ', 'hạt vừng'], {t: 'Hạt gì nhỏ xíu, trắng tinh, nấu lên thành cơm dẻo?'}),
  ],
];

export const EXAMS: Make[][] = RAW.map((list, e) => list.map((g, i) => () => ({...g(), key: `vi:huong-${e + 1}:${i + 1}`})));
