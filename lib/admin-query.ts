/** Lọc, sắp xếp và dựng query string cho trang quản trị (dùng chung cho trang và file CSV) */
import type { SessionMeta } from './store';

export interface AdminFilter {
  q?: string;       // tìm theo tên, ngày sinh, nơi sinh
  g?: string;       // 'male' | 'female'
  p?: string;       // tỉnh / thành phố
  asked?: string;   // '1' = chỉ phiên có câu tự hỏi
  sort?: string;    // 'recent' (mặc định) | 'created' | 'asked'
}

/** Bỏ dấu, viết thường: "Nguyễn Văn Á" -> "nguyen van a" */
export const normText = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();

export function applyFilters(metas: SessionMeta[], f: AdminFilter): SessionMeta[] {
  const q = normText(f.q || '');
  let out = metas.filter(m => {
    if (f.g === 'male' || f.g === 'female') { if (m.gender !== f.g) return false; }
    if (f.p && (m.province || '') !== f.p) return false;
    if (f.asked === '1' && !(m.asked > 0)) return false;
    if (q) {
      const hay = [m.name || '', `${m.day}/${m.month}/${m.year}`, m.province || '', m.city || ''].map(normText).join(' | ');
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (f.sort === 'created') out = [...out].sort((a, b) => b.createdAt - a.createdAt);
  else if (f.sort === 'asked') out = [...out].sort((a, b) => b.asked - a.asked || b.updatedAt - a.updatedAt);
  return out; // mặc định: thứ tự hoạt động cuối, mới nhất trước
}

export function filterQuery(f: AdminFilter, extra: Record<string, string | number | undefined> = {}): string {
  const sp = new URLSearchParams();
  if (f.q) sp.set('q', f.q);
  if (f.g) sp.set('g', f.g);
  if (f.p) sp.set('p', f.p);
  if (f.asked === '1') sp.set('asked', '1');
  if (f.sort && f.sort !== 'recent') sp.set('sort', f.sort);
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export const hasFilter = (f: AdminFilter) => !!(f.q || f.g || f.p || f.asked === '1');
