/**
 * Mẹo phát âm tiếng Anh cho bé nói tiếng Việt: lỗi hay gặp và cách sửa, viết cho bố mẹ đọc cùng con.
 * tipsFor(câu) chọn tối đa một mẹo hợp nhất với câu/từ đó.
 */
type Tip = {re: RegExp; tip: string};

const TIPS: Tip[] = [
  {re: /\bth/i, tip: 'th: thè đầu lưỡi ra giữa hai hàm răng rồi thổi hơi (three, thank you, this). Không đọc như "th" tiếng Việt.'},
  {re: /sh/i, tip: 'sh: chu môi, thổi hơi "suỵt" như khi bảo em bé im lặng (shoes, sheep, shirt).'},
  {re: /\b(dr|tr|gl|cl|fl|fr|cr|bl|br|pl|pr|sk|sw|st|sn|sp)/i, tip: 'Hai phụ âm đứng liền (dr, tr, gl, sw…): đọc dính vào nhau, không chen "ơ" ở giữa. "dress" không đọc thành "đơ-rét".'},
  {re: /\b(j|ge|gi)/i, tip: 'j (jacket, jump): giống "ch" tiếng Việt nhưng rung cổ họng, môi hơi chu ra.'},
  {re: /\br/i, tip: 'r: uốn cong lưỡi ra sau, không chạm vào đâu, môi hơi tròn (run, rice, rabbit). Không rung lưỡi.'},
  {re: /\bv|v\b|ve\b/i, tip: 'v: răng trên chạm nhẹ môi dưới rồi rung (very, have). Không đọc thành "d".'},
  {re: /\bw/i, tip: 'w: chu tròn môi như sắp nói "u" rồi mở ra (walk, water, want).'},
  {re: /\b\w+(ts|ks|ps|ds|gs|ls|ns|ms|rs|es|s)\b/i, tip: 'Số nhiều có "s" ở cuối: nhớ đọc âm "s" nhẹ ở cuối (socks, cars, shoes). Con hay bỏ mất âm này.'},
  {re: /\b\w+(t|d|k|p|ck|ke)\b/i, tip: 'Âm cuối (t, d, k, p): đọc ra hơi nhẹ ở cuối từ, đừng nuốt mất (hat, bed, duck, cup).'},
  {re: /ee|ea/i, tip: 'ee, ea đọc là "i" kéo dài, miệng cười (sheep, tea, eat).'},
];

export function tipsFor(text: string): string | undefined {
  return TIPS.find((t) => t.re.test(text))?.tip;
}
