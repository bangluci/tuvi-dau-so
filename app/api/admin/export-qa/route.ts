import { cookies } from 'next/headers';
import { ADMIN_COOKIE, isAdmin } from '@/lib/admin-auth';
import { getSessions, storeEnabled } from '@/lib/store';
import { CHI_VI, autoPromptLabel } from '@/lib/vi-names';

/**
 * Tải nội dung hỏi đáp của các lá số được tick ở trang quản trị.
 * File CSV (mở bằng Excel): mỗi dòng là một lượt hỏi và câu trả lời của AI.
 * Chỉ đọc dữ liệu, không sửa gì trong database.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX = 500;

const vnTime = (ms: number) =>
  new Date(ms).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour12: false,
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

function cell(v: unknown): string {
  let s = v === undefined || v === null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Bỏ ký hiệu markdown (**đậm**, ##, 【】 thừa) để đọc trong Excel cho gọn */
const plain = (t: string) =>
  t.replace(/\*\*【(.+?)】\*\*:?/g, '【$1】').replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,4}\s+/gm, '').replace(/^\*(.+)\*$/gm, '$1').trim();

async function build(ids: string[]): Promise<Response> {
  const jar = await cookies();
  if (!isAdmin(jar.get(ADMIN_COOKIE)?.value)) return new Response('Chưa đăng nhập', { status: 401 });
  if (!storeEnabled()) return new Response('Chưa kết nối database', { status: 503 });
  if (ids.length === 0) return new Response('Chưa chọn lá số nào. Quay lại, tick vào ô đầu dòng rồi bấm tải.', { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

  // Giữ đúng thứ tự đã tick trên bảng
  const order = new Map(ids.map((id, i) => [id, i]));
  const sessions = (await getSessions(ids.slice(0, MAX))).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));

  const head = ['Tên', 'Giới tính', 'Ngày sinh', 'Giờ sinh', 'Nơi sinh', 'Lượt', 'Kiểu hỏi', 'Câu hỏi', 'Câu trả lời của AI', 'Lập lá số lúc', 'Mã phiên'];
  const lines: string[] = [];
  for (const s of sessions) {
    const b = s.birth;
    const info = [
      b.name || '', b.gender === 'female' ? 'Nữ' : 'Nam', `${b.day}/${b.month}/${b.year}`, CHI_VI[b.hour] ?? '',
      [b.city, b.province].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
    ];
    let turn = 0;
    for (let i = 0; i < s.messages.length; i++) {
      const m = s.messages[i];
      if (m.role !== 'user') continue;
      const next = s.messages[i + 1];
      const answer = next && next.role === 'assistant' ? plain(next.content) : '';
      turn += 1;
      const kind = m.hidden ? autoPromptLabel(m.content).replace(/^Tab /, 'Bấm mục ') : 'Người xem tự hỏi';
      const question = m.hidden ? '' : m.content;
      lines.push([...info, turn, kind, question, answer, vnTime(s.createdAt), s.id].map(cell).join(','));
    }
    if (turn === 0) lines.push([...info, '', 'Chưa hỏi AI', '', '', vnTime(s.createdAt), s.id].map(cell).join(','));
  }

  const csv = '﻿' + [head.map(cell).join(','), ...lines].join('\r\n') + '\r\n';
  const day = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="hoi-dap-${day}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}

/** Từ bảng: form gửi các ô đã tick (name="id") */
export async function POST(req: Request) {
  const form = await req.formData();
  return build(form.getAll('id').map(String));
}

/** Từ trang chi tiết: ?id=... */
export async function GET(req: Request) {
  return build(new URL(req.url).searchParams.getAll('id'));
}
