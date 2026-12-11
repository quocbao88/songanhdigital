/** Cẩm nang bố mẹ học tiếng Anh cùng con (theo Our World 1 và đề cương của trường). */
import type {Guide} from '../../engine/types';

export const enGuides: Guide[] = [
  {
    id: 'e-chung',
    title: 'Học tiếng Anh cùng con khi bố mẹ không giỏi tiếng Anh',
    groups: [],
    goal: 'Ở lớp 1, con nghe hiểu và nói được từ, câu ngắn theo chủ đề. Nghe và nói đi trước, đọc viết theo sau.',
    steps: [
      'Nghe nhiều trước khi nói: bấm 🔊 cho con nghe từ mẫu 2–3 lần rồi mới bảo con nói.',
      'Học bằng cả cơ thể: nói "jump" thì nhảy, "big" thì dang tay rộng. Trẻ nhớ từ qua động tác rất nhanh.',
      'Dùng tiếng Anh trong việc hằng ngày: đếm bậc thang "one, two, three", hỏi màu áo "What color is it?".',
      'Không dịch từng từ: chỉ vào đồ vật và nói tiếng Anh, để con gắn từ với vật.',
      'Bố mẹ phát âm chưa chuẩn thì dùng nút 🔊 làm mẫu. Quan trọng là bố mẹ học cùng và khen con.',
      'Bài "Nhại theo cô" (mỗi Unit học kỳ II): con nghe 🔊 rồi bấm 🎤 nói theo. Máy tô xanh từ nghe khớp, cam từ nghi sai; ô vàng là mẹo phát âm để bố mẹ nhắc con. Máy nghe giọng trẻ em có thể nhầm, bố mẹ là người chấm cuối cùng.',
    ],
    tricks: [
      {name: 'Âm cuối', how: 'Người Việt hay bỏ âm cuối. Nhắc con nói rõ âm cuối: book (k), desk (k), red (d), bus (s).'},
      {name: 'Số nhiều có s', how: 'Một thì không có s, nhiều thì có s: one cat, two cats.'},
      {name: 'Trả lời đủ câu', how: 'Hỏi "What is it?" thì tập trả lời "It\'s a pen." chứ không chỉ "pen".'},
    ],
    mistakes: ['Bắt con đọc chữ khi con chưa nghe quen từ đó.', 'Sửa phát âm liên tục làm con ngại nói: khen trước, sửa một lỗi mỗi lần.'],
    play: ['Simon says: "Simon says touch your nose".', 'Tìm đồ theo màu: "Find something red!"', 'Hát các bài hát thiếu nhi tiếng Anh về số, màu, gia đình.'],
  },
  {
    id: 'e-noi',
    title: 'Chuẩn bị bài thi nói',
    groups: [],
    goal: 'Con trả lời tự tin các câu hỏi cá nhân, nói về tranh, trả lời câu hỏi với thẻ tranh như trong đề ôn tập của trường. Học kỳ II có bài thi thử riêng theo Unit 5–9 (quần áo, đồ chơi, cơ thể, đồ ăn, con vật).',
    steps: [
      'Luyện từng phần: Part I (chào hỏi, tên, tuổi, màu yêu thích), Part II (tranh cảnh, vị trí đồ vật), Part III (thẻ tranh: ai, đang làm gì, ở đâu).',
      'Đóng vai cô giáo: bố mẹ hỏi đúng câu trong đề, con trả lời. Đổi vai để con hỏi lại.',
      'Dạy con câu cứu nguy: "Sorry, can you say it again?" khi chưa nghe rõ.',
    ],
    mistakes: ['Học thuộc lòng cả bài nói: con dễ quên khi cô hỏi khác đi một chút. Hãy luyện hỏi đáp linh hoạt.'],
  },
];
