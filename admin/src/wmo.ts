/** Mã thời tiết WMO (Open-Meteo) → biểu tượng và chữ tiếng Việt. Dùng chung cho trang và email. */
const WMO: [number[], string, string][] = [
  [[0], '☀️', 'Trời quang'],
  [[1], '🌤️', 'Ít mây'],
  [[2], '⛅', 'Có mây'],
  [[3], '☁️', 'Nhiều mây'],
  [[45, 48], '🌫️', 'Sương mù'],
  [[51, 53, 55], '🌦️', 'Mưa phùn'],
  [[56, 57], '🌧️', 'Mưa phùn lạnh'],
  [[61], '🌧️', 'Mưa nhỏ'],
  [[63], '🌧️', 'Mưa vừa'],
  [[65], '🌧️', 'Mưa to'],
  [[66, 67], '🌧️', 'Mưa lạnh'],
  [[71, 73, 75, 77], '🌨️', 'Tuyết'],
  [[80], '🌦️', 'Mưa rào nhẹ'],
  [[81], '🌧️', 'Mưa rào'],
  [[82], '⛈️', 'Mưa rào rất to'],
  [[85, 86], '🌨️', 'Mưa tuyết'],
  [[95], '⛈️', 'Dông'],
  [[96, 99], '⛈️', 'Dông, mưa đá'],
];

const find = (code: number) => WMO.find(([c]) => c.includes(code));
export const wmoText = (code: number) => find(code)?.[2] ?? 'Không rõ';
/** Ban đêm trời quang hoặc ít mây thì dùng trăng thay mặt trời. */
export const wmoIcon = (code: number, day = true) => (!day && code <= 1 ? '🌙' : !day && code === 2 ? '☁️' : (find(code)?.[1] ?? '🌡️'));

/** Chỉ số chất lượng không khí (US AQI) → mức và lời khuyên ngắn. */
export function aqiLevel(aqi: number): {label: string; tip: string; level: 'good' | 'fair' | 'bad' | 'worse'} {
  if (aqi <= 50) return {label: 'Tốt', tip: 'Không khí trong lành.', level: 'good'};
  if (aqi <= 100) return {label: 'Trung bình', tip: 'Người nhạy cảm nên hạn chế ở ngoài lâu.', level: 'fair'};
  if (aqi <= 150) return {label: 'Kém', tip: 'Trẻ em, người già nên đeo khẩu trang khi ra ngoài.', level: 'bad'};
  if (aqi <= 200) return {label: 'Xấu', tip: 'Cả nhà nên đeo khẩu trang, hạn chế ra ngoài.', level: 'worse'};
  return {label: 'Rất xấu', tip: 'Ở trong nhà, đóng cửa sổ nếu có thể.', level: 'worse'};
}
