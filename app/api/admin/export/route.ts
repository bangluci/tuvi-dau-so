import { cookies } from 'next/headers';
import { ADMIN_COOKIE, isAdmin } from '@/lib/admin-auth';
import { applyFilters } from '@/lib/admin-query';
import { loadIndex, storeEnabled } from '@/lib/store';
import { CHI_VI, JU_VI, MAJOR_STAR_VI } from '@/lib/vi-names';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const vnTime = (ms: number) =>
  new Date(ms).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour12: false,
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

/** Một ô CSV: bọc nháy kép; chặn ô bắt đầu bằng = + - @ để Excel không chạy như công thức */
function cell(v: unknown): string {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const jar = await cookies();
  if (!isAdmin(jar.get(ADMIN_COOKIE)?.value)) return new Response('Chưa đăng nhập', { status: 401 });
  if (!storeEnabled()) return new Response('Chưa kết nối database', { status: 503 });

  const sp = new URL(req.url).searchParams;
  const { metas } = await loadIndex();
  const rows = applyFilters(metas, {
    q: sp.get('q') || undefined, g: sp.get('g') || undefined, p: sp.get('p') || undefined,
    asked: sp.get('asked') || undefined, sort: sp.get('sort') || undefined,
  });

  const head = ['Lập lúc', 'Hoạt động cuối', 'Tên', 'Giới tính', 'Ngày sinh', 'Giờ sinh', 'Nơi sinh', 'Chính tinh cung Mệnh', 'Cung Mệnh tại', 'Cục', 'Số câu tự hỏi', 'Mã phiên'];
  const lines = rows.map(m => [
    vnTime(m.createdAt), vnTime(m.updatedAt), m.name || '', m.gender === 'female' ? 'Nữ' : 'Nam',
    `${m.day}/${m.month}/${m.year}`, CHI_VI[m.hour] ?? '',
    [m.city, m.province].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
    (m.mingStars || []).map(n => MAJOR_STAR_VI[n] || n).join(', ') || 'Vô chính diệu',
    CHI_VI[m.mingBranch] ?? '', JU_VI[m.ju] || m.ju || '', m.asked, m.id,
  ].map(cell).join(','));

  const csv = '﻿' + [head.map(cell).join(','), ...lines].join('\r\n') + '\r\n';
  const day = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="la-so-${day}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
