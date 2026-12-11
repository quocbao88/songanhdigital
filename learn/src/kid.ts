/** Định dạng ngày giờ kiểu Việt Nam. (Tên bé và kết quả giờ lưu theo tài khoản, xem progress.ts.) */
export const fmtDate = (sec: number) =>
  new Date(sec * 1000).toLocaleString('vi-VN', {day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'});
