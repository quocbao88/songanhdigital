/** Cẩm nang bố mẹ dạy Tiếng Việt 1: học vần (học kỳ I) và đọc hiểu (học kỳ II). */
import type {Guide} from '../../engine/types';
import {TOPICS} from './hk2';

const vanGroups = (from: number, to: number) => Array.from({length: (to - from) / 10 + 1}, (_, i) => `Học vần · Bài ${from + i * 10}–${from + i * 10 + 9}`);
const HK2 = [...TOPICS.map((t) => `Chủ đề ${t.n} · ${t.name}`), 'Ôn tập cuối năm'];

export const viGuides: Guide[] = [
  {
    id: 'v-chung',
    title: 'Nguyên tắc chung khi dạy con đọc',
    groups: [],
    goal: 'Cuối lớp 1, con đọc trơn đoạn văn ngắn, tốc độ khoảng 40–60 tiếng một phút (yêu cầu của chương trình 2018), hiểu nội dung đơn giản.',
    steps: [
      'Đọc theo cách cô dạy ở lớp: đọc âm, không đọc tên chữ. b đọc là "bờ" (không đọc "bê"), c đọc là "cờ", d đọc là "dờ".',
      'Mỗi ngày đọc to 10 phút. Con đọc, bố mẹ nghe. Đều đặn quan trọng hơn đọc lâu.',
      'Đánh vần chỉ là bước đệm: đánh vần một lần rồi đọc trơn ngay, đừng để con đánh vần mãi.',
      'Chỉ cho con đọc chữ đã học. Gặp chữ chưa học thì bố mẹ đọc hộ, khen con đọc được phần còn lại.',
      'Bố mẹ đọc truyện cho con nghe mỗi tối: con nghe nhiều từ hay, sau này đọc hiểu tốt hơn.',
    ],
    mistakes: ['So sánh con với bạn: mỗi bé biết đọc vào một thời điểm khác nhau, chậm vài tuần là bình thường.', 'Sửa từng lỗi nhỏ khi con đang đọc: để con đọc hết câu rồi mới cùng đọc lại chỗ sai.'],
  },
  {
    id: 'v-am',
    title: 'Học âm, chữ và dấu thanh (bài 1–30)',
    groups: vanGroups(1, 21),
    goal: 'Nhận ra và đọc đúng các âm, chữ ghi âm, 6 thanh; ghép âm đầu với vần (lúc đầu vần chỉ là một nguyên âm) thành tiếng.',
    steps: [
      'Đánh vần theo mô hình: âm đầu + vần + thanh. Ví dụ "bà": bờ – a – ba – huyền – bà.',
      'Dấu thanh gắn với động tác tay: huyền (tay kéo xuống chéo), sắc (tay kéo lên chéo), hỏi (vẽ móc câu), ngã (vẽ sóng), nặng (chấm tay xuống). Con vừa đọc vừa làm động tác.',
      'Chữ ghi âm có hai, ba chữ cái (ch, kh, nh, ng, ngh, gh, th, tr, ph, qu, gi): coi như một âm. "ngh" đọc là "ngờ", gọi là "ngờ kép".',
      'Mỗi âm mới, tìm 3 đồ vật trong nhà bắt đầu bằng âm đó: m: mẹ, mũ, mèo.',
    ],
    tricks: [
      {name: 'Luật e, ê, i', how: 'Trước e, ê, i thì viết k, gh, ngh. Trước các chữ còn lại thì viết c, g, ng.', ex: 'kẻ, ghế, nghé nhưng cá, gà, ngô'},
      {name: 'Nhớ dấu hỏi, dấu ngã', how: 'Nghe giọng: hỏi đọc gãy xuống rồi lên (cỏ, củ), ngã đọc ngân lên (cỗ, mũ). Với chữ khó, học thuộc theo từ.'},
    ],
    mistakes: ['Lẫn l/n, s/x, tr/ch, r/d/gi do giọng địa phương: luyện theo cặp từ có tranh (lá – ná, sao – xao).', 'Quên dấu thanh khi đọc: cho con chỉ tay vào dấu trước khi đọc.'],
    play: ['Ghép chữ bằng thẻ: viết âm đầu, vần, dấu ra thẻ, con ghép thành tiếng có nghĩa.', 'Thi tìm đồ vật theo âm đầu trong 1 phút.'],
  },
  {
    id: 'v-van',
    title: 'Học vần (bài 31–83)',
    groups: [...vanGroups(31, 71), 'Ôn tập học kỳ I · Bài 81–83'],
    goal: 'Đọc đúng các vần có âm cuối (an, am, ac, at, ap, anh, ach, ang…), vần có nguyên âm đôi (iê, uô, ươ), vần có âm đệm (oa, oe, uy, uân…), đọc trơn câu ngắn.',
    steps: [
      'Đánh vần vần trước, ghép tiếng sau: a – nờ – an; bờ – an – ban – huyền – bàn. Thuần thục rồi thì đọc trơn "an", "bàn".',
      'Gom vần thành họ: an, ăn, ân cùng kết thúc bằng n; ac, ăc, âc cùng kết thúc bằng c. Học cả họ một lúc dễ nhớ hơn.',
      'Đọc từ có tranh trước, rồi câu, rồi đoạn. Chỉ tay dưới từng tiếng khi đọc.',
      'Bài "Luyện đọc to": con bấm 🎤 đọc, máy tô xanh tiếng nghe khớp, tô cam tiếng nghi sai. Máy có thể nghe nhầm giọng trẻ em, nên bố mẹ là người chấm cuối cùng.',
    ],
    tricks: [
      {name: 'Vần có c, t, p, ch ở cuối', how: 'Chỉ đi với dấu sắc hoặc dấu nặng. Con viết "hàt" là sai ngay.', ex: 'hát, hạt, cặp, sách, lịch'},
      {name: 'ia, iê, yê', how: 'Không có âm cuối thì viết ia (mía); có âm cuối thì iê (tiên); đứng đầu tiếng có âm cuối thì yê (yên).'},
      {name: 'Vị trí dấu thanh', how: 'Dấu đặt trên chữ chính của vần: chữ có mũ, có móc (ê, ơ, ô, ă, â, ư) được ưu tiên.', ex: 'tiếng, người, thuyền'},
    ],
    mistakes: ['Đọc lẫn an/ang, ac/at, ai/ay: luyện cặp từ có tranh (bàn – bàng, hát – hạc, tai – tay).', 'Đọc ngắt từng tiếng như robot: đọc mẫu cả cụm từ để con bắt chước nhịp.'],
    play: ['Tìm tiếng cùng vần: bố mẹ nói "cam", con tìm "lam, tám, nấm…".', 'Đọc biển hiệu trên đường: con tìm những chữ con đã đọc được.'],
  },
  {
    id: 'v-doc',
    title: 'Đọc hiểu và viết câu (học kỳ II)',
    groups: HK2,
    goal: 'Đọc trơn bài đọc ngắn, trả lời câu hỏi về nội dung, viết câu trả lời ngắn có viết hoa đầu câu và dấu chấm cuối câu. Thêm các vần khó, ít gặp (uây, oang, uyt, oong, oay, eng, oanh…).',
    steps: [
      'Trước khi đọc: xem tranh, đoán bài nói về gì.',
      'Trong khi đọc: lần đầu đọc chậm cho đúng, lần hai đọc trơn, lần ba đọc diễn cảm (lên giọng câu hỏi, vui ở câu cảm thán).',
      'Sau khi đọc: hỏi Ai? Ở đâu? Làm gì? Vì sao? Con tìm câu trả lời trong bài và chỉ tay vào đó.',
      'Viết câu trả lời: nói câu trả lời thành câu đầy đủ trước, rồi mới viết. Nhắc viết hoa chữ đầu, chấm cuối câu.',
      'Theo dõi tốc độ đọc trong bài "Luyện đọc to" (máy ghi số tiếng mỗi phút). Chỉ để bố mẹ biết con tiến bộ, không ép con đọc nhanh.',
    ],
    tricks: [
      {name: 'Tìm câu trả lời trong bài', how: 'Câu hỏi có từ gì thì tìm từ đó trong bài, câu trả lời thường ở ngay đó.', ex: 'Hỏi "Bin làm việc gì?" thì tìm chữ "Bin" trong bài.'},
      {name: 'Chính tả s/x, tr/ch, l/n', how: 'Học theo từ có tranh, không học luật. Viết sai từ nào, ghi từ đó vào sổ tay và ôn lại.'},
    ],
    mistakes: ['Trả lời cụt một từ: hướng con nói thành câu ("Bin xếp bát đũa").', 'Đọc nhanh nhưng không hiểu: hỏi lại nội dung sau mỗi đoạn.'],
    play: ['Kể lại câu chuyện vừa đọc cho ông bà nghe.', 'Đổi vai: con hỏi, bố mẹ trả lời (cố tình trả lời sai để con sửa).'],
  },
];
