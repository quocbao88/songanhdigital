/**
 * Tranh cắt từ đề cương ôn tập của lớp (trang Speaking). Tranh là tài liệu của trường nên
 * chỉ phục vụ sau khi đăng nhập và không nằm trong thư mục công khai hay trên GitHub
 * (thư mục private/ được .gitignore bỏ qua). Ảnh đi kèm mã Worker khi deploy.
 */
import scene from '../private/learn/scene.jpg';
import lamp from '../private/learn/lamp.png';
import chair from '../private/learn/chair.png';
import bedroom from '../private/learn/bedroom.jpg';
import kitchen from '../private/learn/kitchen.jpg';
import livingRoom from '../private/learn/living-room.jpg';
import family from '../private/learn/family.jpg';

const JPG = 'image/jpeg';
const PNG = 'image/png';

const IMAGES: Record<string, [ArrayBuffer, string]> = {
  'scene.jpg': [scene, JPG],
  'lamp.png': [lamp, PNG],
  'chair.png': [chair, PNG],
  'bedroom.jpg': [bedroom, JPG],
  'kitchen.jpg': [kitchen, JPG],
  'living-room.jpg': [livingRoom, JPG],
  'family.jpg': [family, JPG],
};

export function learnImage(name: string): Response | null {
  const img = Object.hasOwn(IMAGES, name) ? IMAGES[name] : undefined;
  if (!img) return null;
  return new Response(img[0], {
    headers: {
      'Content-Type': img[1],
      // Riêng tư: trình duyệt được giữ một tuần, máy chủ trung gian không được lưu.
      'Cache-Control': 'private, max-age=604800',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
