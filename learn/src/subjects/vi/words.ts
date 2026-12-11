/**
 * Ngân hàng từ và câu do trang tự soạn (không chép sách). Mỗi dòng: từ|tranh (tranh có thể bỏ trống).
 * Bài học đầu tiên bé đọc được một từ được tính bằng mã (firstLesson), nên không cần ghi tay.
 */
import {firstLesson} from './sequence';

export type WordItem = {w: string; pic?: string; n: number};

const RAW = `
bà|👵
ba|
bé|👶
bê|🐮
bò|🐄
bó|💐
bơ|🥑
bố|👨
cá|🐟
cà|🍆
cỏ|🌿
cờ|🚩
cô|👩‍🏫
có|
cổ|
cọ|🖌️
đá|🪨
đò|🛶
đỏ|🔴
dê|🐐
dế|🦗
bể|
bờ|
ô|☂️
ổ|🪺
ô tô|🚗
cà phê|☕
lá|🍃
lê|🍐
lọ|🏺
bi|
kê|
kẻ|
khế|
khỉ|🐒
hổ|🐯
hồ|
hè|☀️
hề|🤡
chó|🐶
chè|🍵
chú|
chị|
củ|
cú|🦉
cụ|
li|🥤
hũ|🍯
bí|
đu đủ|
chữ|
lừa|
mẹ|👩
mũ|🧢
mì|🍜
me|
na|
nơ|🎀
nụ|
nho|🍇
nhà|🏠
gà|🐔
gỗ|🪵
giỏ|🧺
gió|🌬️
ghế|🪑
ghẹ|🦀
ngô|🌽
ngõ|
ngủ|😴
nghé|🐃
nghỉ|
nghệ|
ngà|
nhổ|
nhớ|
ngã|
gì|
giá|
rổ|🧺
rễ|
rùa|🐢
sò|🐚
sổ|📒
số|
su su|
tô|🥣
tre|🎋
trà|🍵
thỏ|🐇
thư|✉️
thìa|🥄
mía|
bìa|
cua|🦀
cửa|🚪
dưa|🍉
mưa|🌧️
ngựa|🐴
sữa|🥛
quạ|🐦‍⬛
quả|
quê|
quà|🎁
phở|🍲
phố|
vở|📓
vẽ|🎨
ví|👛
xe|🚲
xô|🪣
xe ca|🚌
y tá|👩‍⚕️
chùa|
lúa|🌾
búa|🔨
dừa|🥥
cá rô|
bàn|
chăn|
cân|⚖️
sân|
lan|
khăn|🧣
chân|🦶
rắn|🐍
bạn|
nhãn|
con|
nón|👒
hòn|
chồn|
lợn|🐷
sơn|
ngón|
sen|🪷
kèn|🎺
đèn|💡
nhện|🕷️
tên|
nến|🕯️
pin|🔋
giun|🪱
bún|
cam|🍊
tám|8️⃣
tằm|🐛
nấm|🍄
ấm|🫖
mâm|
tôm|🦐
cốm|
cơm|🍚
rơm|
thơm|
kem|🍦
nem|
đêm|🌃
kim|🪡
chim|🐦
tim|❤️
chùm|
tai|👂
hai|2️⃣
tay|✋
váy|👗
máy bay|✈️
dây|
mây|☁️
cây|🌳
voi|🐘
còi|
sói|🐺
ổi|
chổi|🧹
bơi|🏊
dơi|🦇
thổi|
núi|⛰️
túi|👜
mũi|👃
gửi|
ngửi|
củi|
vui|😊
sao|⭐
dao|🔪
áo|👕
táo|🍎
mèo|🐱
kéo|✂️
kẹo|🍬
heo|🐖
leo|
rau|🥬
cầu|🌉
trâu|🐃
sâu|🐛
gấu|🐻
lều|⛺
kêu|
rìu|🪓
cừu|🐑
lựu|
bác|
lạc|🥜
nhạc|🎵
mắc|
gấc|
cóc|🐸
sóc|🐿️
cốc|🥛
ốc|🐌
mực|🦑
học|
đọc|
hát|🎤
cát|
bát|🥣
mắt|👁️
mật|🍯
đất|
cà rốt|🥕
ớt|🌶️
vợt|🏸
thớt|
bột|
vẹt|🦜
tết|🧧
mít|
vịt|🦆
thịt|🥩
bút|✏️
phút|
mứt|
xe đạp|🚲
cặp|🎒
tháp|🗼
hộp|📦
lớp|🏫
chớp|⚡
dép|🩴
bếp|🍳
búp bê|🪆
chụp|📷
chanh|🍋
bánh|🍞
xanh|
kính|👓
xinh|
sách|📖
gạch|🧱
ếch|🐸
lịch|📅
thang|🪜
vàng|
trăng|🌙
măng|
bảng|
ong|🐝
bóng|⚽
sông|
bông|🌼
trống|🥁
gừng|🫚
trứng|🥚
xiếc|🎪
tiên|🧚
biển|🌊
điện|
thiệp|💌
chiêng|
tiếng|
yên|
viết|✍️
diều|🪁
yêu|
chuối|🍌
muối|🧂
suối|
buồm|⛵
thuốc|💊
chuột|🐭
chuông|🔔
uống|
mười|🔟
người|
hươu|🦌
nước|💧
thước|📏
lược|
bướm|🦋
mướp|
vườn|🏡
gương|🪞
giường|🛏️
trường|🏫
hoa|🌸
loa|📢
khoá|🔑
khoẻ|💪
ngoan|
xoăn|
khoai|🍠
xoài|🥭
tàu thuỷ|🚢
xuân|🌱
tuần|
thuyền|🚣
tuyết|❄️
`;

export const WORDS: WordItem[] = RAW.trim()
  .split('\n')
  .map((l) => {
    const [w, pic] = l.split('|');
    return {w, pic: pic || undefined, n: firstLesson(w)};
  })
  .filter((x) => Number.isFinite(x.n));

/** Câu ngắn tự soạn để bé đọc, xếp từ thành câu. */
const SENTENCE_RAW = `
Bà bế bé.
Bé có cá.
Bố có ô.
Cô có cờ đỏ.
Bò có cỏ.
Dê có cỏ.
Bé đi đò.
Dì có lê.
Bé kể cho bà.
Hè, bé đi hồ.
Chú khỉ có quả.
Mẹ mua mía cho bé.
Bé nhổ cỏ.
Gà mẹ ở ổ.
Bà ghé nhà bé.
Nghé đi ra ngõ.
Bé ngủ ở nhà bà.
Bố đi xe ra phố.
Chị Hà vẽ thỏ.
Mưa to, bé ở nhà.
Quê bà có ngựa.
Bé tô vở.
Mẹ mua quà cho bé.
Nam có bạn mới.
Mẹ đan khăn cho bé.
Đàn gà ra sân.
Con lợn ăn no.
Bé ăn kem.
Bé ăn cơm với mẹ.
Mẹ nấu canh cua.
Voi to, chó nhỏ.
Bé đi chơi núi.
Con mèo kêu meo meo.
Bé mặc áo mới.
Chim hót trên cây.
Vịt bơi ở hồ.
Bé có cái bút mới.
Bé thích đọc sách.
Bé hát rất hay.
Ong bay trong vườn hoa.
Bé giúp mẹ xếp dép.
Ếch kêu ộp ộp.
Bé viết chữ đẹp.
Diều bay cao trên trời.
Bé yêu bố mẹ.
Con chuột trốn mèo.
Hươu cao cổ ăn lá.
Nước suối mát lạnh.
Con đường tới trường có hoa.
Bé ngoan, mẹ khen.
Mùa xuân, hoa nở khắp nơi.
Thuyền đi trên sông.
Bé khoẻ vì ăn đủ chất.
Bố chở bé đi học.
Sách vở để trên bàn.
Trăng rằm sáng tỏ.
`;

export type SentenceItem = {s: string; n: number};
export const SENTENCES: SentenceItem[] = SENTENCE_RAW.trim()
  .split('\n')
  .map((s) => ({s, n: firstLesson(s)}))
  .filter((x) => Number.isFinite(x.n));
