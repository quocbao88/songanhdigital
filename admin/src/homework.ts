/** Tách tin nhắn dặn dò của cô giáo thành từng việc cho bé. Chỉ dùng luật chữ, không gọi AI. */

export type HomeTask = {text: string; due: string};

export const SUBJECT_PREFIX = /^(Tiếng Việt|Toán|Tiếng Anh): ([\s\S]+)$/;

/** Môn được nói thẳng trong câu. */
const subjectOf = (s: string) =>
  /tiếng việt/i.test(s) || /(?<!\p{L})TV(?!\p{L})/u.test(s)
    ? 'Tiếng Việt'
    : /(?<!\p{L}|thanh )toán(?!\p{L})/iu.test(s)
      ? 'Toán'
      : /tiếng anh|english|speaking|worksheet|weekend review/i.test(s) || /(?<!\p{L})TA(?!\p{L})/u.test(s)
        ? 'Tiếng Anh'
        : '';
// Câu không nói môn, đoạn tin cũng không: đoán theo kiểu bài chỉ Tiếng Việt mới có.
const VIETNAMESE_WORK = /bài đọc|luyện đọc|tập đọc|chính tả|tập viết|(?<!\p{L})vần(?!\p{L})/iu;

const BULLET = /^\s*(?:[✅☑✔]|[-–—•·*+](?=\s*\p{L})|\d{1,2}[.)]\s)/u;
const ACTION = /^(?:đọc|làm|hoàn thành|ôn|viết|học|luyện|xem lại|nghe|lắng nghe|quay|tập|chuẩn bị|mang)(?!\p{L})/iu;
const PREPARE = /(?<!\p{L})(?:chuẩn bị|mang theo)(?!\p{L}).*/iu;
// Lời nhắc chỉ thành việc khi có đồ cần mang ("chuẩn bị tâm thế thoải mái" thì không).
const SUPPLIES = /(?<!\p{L})(?:đồ|bút|sách|vở|tẩy|thước|màu|giấy|keo|kéo|áo|mũ|giày|bình nước|phiếu)(?!\p{L})/iu;
const DEADLINE = /^(?:hạn|thời hạn|deadline)(?!\p{L})/iu;
// Dòng gạch đầu dòng phải có ít nhất hai từ thật (thanh thả tim đọc từ ảnh thành "—mrrr mt:bmrm'…").
const REAL_WORDS = /(?:(?<!\S)\p{L}{2,}[,.:)]?(?!\S)[\s\S]*?){2}/u;
// Chữ đọc từ ảnh chụp: biểu tượng ✅ ⏰ thành một hai "từ" rác ("CA", "Ñ", "L2]") trước chữ đầu dòng, "Đọc" thành "bọc".
const OCR_JUNK = /^(?:\S{1,3}\s+){1,2}(?=(?:Đọc|[bp]ọc|Làm|Hoàn thành|Ôn|Viết|Luyện|Xem lại|Nghe|Lắng nghe|Quay|Tập|Chuẩn bị|Đồ dùng|Hạn|Nhớ)(?!\p{L}))/u;
// Ngày của tin: "Ngày 22/12", "T4 16/12/2026", "20:13 14/12/2026".
const MESSAGE_DATE = /(?:ngày|^T[2-7]|^CN|^\d{1,2}:\d{2})\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/iu;
const ANY_DATE = /(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/;
// Dòng ngày đọc từ ảnh bị dính giờ hoặc thứ: "201314/12/2026", "T416/12/2026", "1510/12/2026" (T đọc thành 1).
const GLUED_DATE = /^.{0,6}?(\d{2})\/(\d{1,2})\/(\d{4})$/;

const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

/** Ngày đi học kế tiếp (bỏ thứ Bảy, Chủ nhật): hạn mặc định của bài giao hôm `date`. */
function nextSchoolDay(date: string) {
  const d = new Date(`${date}T00:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
}

/** Ngày đọc được trong câu, hoặc ''. Không ghi năm thì lấy năm cho ngày gần hôm nay nhất (tin cuối tháng 12 dán đầu tháng 1). */
function readDate(match: RegExpExecArray | null, today: string) {
  if (!match) return '';
  const [, day, month, year] = match;
  const [d, m] = [Number(day), Number(month)];
  if (d < 1 || d > 31 || m < 1 || m > 12) return '';
  if (year) return iso(Number(year), m, d);
  const now = Date.parse(today);
  const y = Number(today.slice(0, 4));
  return [y - 1, y, y + 1].map((yy) => iso(yy, m, d)).sort((a, b) => Math.abs(Date.parse(a) - now) - Math.abs(Date.parse(b) - now))[0];
}

export function parseHomework(message: string, today: string): HomeTask[] {
  const tasks: HomeTask[] = [];
  let date = today;
  let context = ''; // môn của đoạn tin đang đọc, dùng cho dòng việc không tự nói môn
  let start = 0; // việc đầu tiên của tin đang đọc
  let deadline = ''; // "Hạn nộp: …" của tin đang đọc
  for (const raw of message.normalize('NFC').split('\n')) {
    const line = raw
      .replace(/@All/gi, '')
      .replace(/^[^\p{L}\p{N}]+/u, '')
      .replace(/^\d{1,2}[.)]\s+/, '')
      .replace(OCR_JUNK, '')
      .replace(/^[bp]ọc(?= (?:và|nhiều|bài))/u, 'Đọc')
      .trim();
    if (!line) continue;
    if (DEADLINE.test(line)) {
      // Hạn ghi trong tin áp cho cả các việc phía trên và phía dưới của chính tin đó.
      deadline = readDate(ANY_DATE.exec(line), today) || deadline;
      if (deadline) for (const t of tasks.slice(start)) t.due = deadline;
      continue;
    }
    let task = (BULLET.test(raw) && REAL_WORDS.test(line)) || ACTION.test(line) ? line : '';
    if (!task) {
      const found = readDate(MESSAGE_DATE.exec(line) ?? GLUED_DATE.exec(line), today);
      if (found) date = found;
      // Lời mở đầu một tin mới đặt lại môn, hạn; câu có "môn …" thì đổi môn.
      const opening = /dặn dò|xin gửi|thân mến/i.test(line);
      if (found || opening) [start, deadline] = [tasks.length, ''];
      if (opening) context = subjectOf(line);
      else if (/(?<!\p{L})môn(?!\p{L})/iu.test(line) && subjectOf(line)) context = subjectOf(line);
      // Lời nhắc đồ dùng: cả dòng "Đồ dùng cần chuẩn bị: …", hoặc đoạn "chuẩn bị …" nằm giữa câu.
      const prepare = /^chúc/i.test(line) ? '' : (PREPARE.exec(line)?.[0] ?? '');
      if (prepare && SUPPLIES.test(line.startsWith('Đồ dùng') ? line : prepare)) task = line.startsWith('Đồ dùng') ? line : prepare;
    }
    task = task
      .replace(/\s+(?:ạ|nhé)(?=\s*(?:[:.!,]|$))/giu, '')
      .replace(/[\s.;:!]+$/u, '')
      .trim();
    if (!task) continue;
    task = task[0].toUpperCase() + task.slice(1);
    const subject = subjectOf(task) || context || (VIETNAMESE_WORK.test(task) ? 'Tiếng Việt' : '');
    tasks.push({text: (subject ? `${subject}: ${task}` : task).slice(0, 500), due: deadline || nextSchoolDay(date)});
  }
  // Dán trùng một tin thì chỉ giữ một lần (lọc sau cùng vì hạn nộp có thể đổi hạn của việc đã đọc).
  return tasks.filter((t, i) => tasks.findIndex((x) => x.text === t.text && x.due === t.due) === i);
}
