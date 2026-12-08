import { cookies } from 'next/headers';
import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';
import { ADMIN_COOKIE, adminConfigured, isAdmin } from '@/lib/admin-auth';
import { applyFilters, filterQuery, hasFilter, type AdminFilter } from '@/lib/admin-query';
import { getSession, loadIndex, storeEnabled, type SessionMeta, type StoredSession } from '@/lib/store';
import { CHI_VI, JU_VI, MAJOR_STAR_VI, autoPromptLabel } from '@/lib/vi-names';
import { DownloadSelected, SelectAll } from './SelectRows';

/**
 * Trang quản trị: sổ các lá số đã lập (thông tin lá số + hỏi đáp với AI).
 * Khóa bằng mật khẩu ADMIN_KEY. Chỉ đọc dữ liệu; không sửa, không xóa bản ghi nào.
 */
export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;
const DAY = 24 * 3600_000;
const VN_OFFSET = 7 * 3600_000;

/** Ngày theo giờ Việt Nam, dạng 2026-12-08 */
const dayKey = (ms: number) => new Date(ms + VN_OFFSET).toISOString().slice(0, 10);
const fmtTime = (ms: number) =>
  new Date(ms).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh', hour12: false,
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

const birthDate = (m: { day: number; month: number; year: number }) => `${m.day}/${m.month}/${m.year}`;
const placeOf = (province?: string, city?: string) =>
  [city, province].filter((v, i, a) => v && a.indexOf(v) === i).join(', ');
const mingOf = (stars: string[] | undefined, branch: number | undefined) => ({
  stars: (stars || []).map(n => MAJOR_STAR_VI[n] || n).join(', ') || 'Vô chính diệu',
  at: CHI_VI[branch ?? -1] ?? '?',
});

/** Vị trí 12 chi trên lá số: [hàng, cột] trong lưới 4×4 (Tỵ Ngọ Mùi Thân ở trên; Dần Sửu Tý Hợi ở dưới) */
const RING: [number, number][] = [
  [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4],
];

function Bar({ authed }: { authed?: boolean }) {
  return (
    <header className="adm-bar">
      <div className="adm-bar-in">
        <Link href="/admin" className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true">✦</span>
          <span>Tử Vi Đẩu Số</span>
          <small>Quản trị</small>
        </Link>
        <div className="adm-bar-actions">
          <Link href="/" className="adm-bar-link">Mở trang lập lá số</Link>
          {authed && (
            <form method="post" action="/api/admin/logout">
              <button type="submit" className="adm-bar-btn">Đăng xuất</button>
            </form>
          )}
        </div>
      </div>
    </header>
  );
}

/** Giờ ứng với 12 chi, vẽ trên khung lá số ở màn đăng nhập */
const CHI_HOURS = ['23–1 giờ', '1–3 giờ', '3–5 giờ', '5–7 giờ', '7–9 giờ', '9–11 giờ', '11–13 giờ', '13–15 giờ', '15–17 giờ', '17–19 giờ', '19–21 giờ', '21–23 giờ'];

/** Màn chưa đăng nhập: khung lá số bên trái, nội dung (ô mật khẩu hoặc hướng dẫn) bên phải */
function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <div className="adm-auth">
      <aside className="adm-auth-side">
        <Link href="/admin" className="adm-brand">
          <span className="adm-brand-mark" aria-hidden="true">✦</span>
          <span>Tử Vi Đẩu Số</span>
        </Link>
        <div className="adm-auth-chart" aria-hidden="true">
          <div className="adm-auth-ring">
            {RING.map(([row, col], h) => (
              <div key={h} className="adm-auth-cell" style={{ gridRow: row, gridColumn: col }}>
                <b>{CHI_VI[h]}</b>
                <span>{CHI_HOURS[h]}</span>
              </div>
            ))}
            <div className="adm-auth-mid">
              <b>Sổ lá số</b>
              <span>Trang quản trị</span>
            </div>
          </div>
        </div>
        <p className="adm-auth-note">Nơi xem ai đã lập lá số và họ hỏi AI điều gì. Không lưu địa chỉ IP của người xem.</p>
      </aside>
      <main className="adm-auth-main">
        <div className="adm-auth-box">
          {children}
          <div className="adm-auth-foot"><Link href="/">← Về trang lập lá số</Link></div>
        </div>
      </main>
    </div>
  );
}

function Shell({ children, authed }: { children: ReactNode; authed?: boolean }) {
  return (
    <>
      <Bar authed={authed} />
      <main className="adm-main">{children}</main>
    </>
  );
}

/** Câu trả lời của AI: tiêu đề **【...】** hoặc ##, gạch đầu dòng, **đậm** */
function Answer({ text }: { text: string }) {
  const inline = (t: string, k: string | number) =>
    t.split(/\*\*(.+?)\*\*/).map((part, j) => (j % 2 ? <strong key={`${k}-${j}`}>{part}</strong> : <span key={`${k}-${j}`}>{part}</span>));
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = (k: number | string) => {
    if (list.length) {
      blocks.push(<ul key={`ul-${k}`}>{list.map((li, i) => <li key={i}>{inline(li, i)}</li>)}</ul>);
      list = [];
    }
  };
  text.split('\n').forEach((raw, i) => {
    const line = raw.trim();
    const head = line.match(/^\*\*【(.+?)】\*\*:?$/) || line.match(/^#{1,4}\s+(.+)$/) || line.match(/^【(.+?)】$/);
    const bullet = line.match(/^(?:[-*•]|\d+[.)])\s+(.+)$/);
    if (head) { flush(i); blocks.push(<h4 key={i}>{head[1].replace(/\*\*/g, '')}</h4>); }
    else if (bullet) list.push(bullet[1]);
    else if (!line) flush(i);
    else { flush(i); blocks.push(<p key={i}>{inline(line.replace(/^\*(.+)\*$/, '$1'), i)}</p>); }
  });
  flush('end');
  return <div className="adm-answer">{blocks}</div>;
}

/** Bước tự động của giao diện, viết theo việc người xem đã làm */
function stepLabel(content: string): string {
  const label = autoPromptLabel(content);
  if (label.startsWith('Tab ')) return `Người xem mở tab ${label.slice(4)}`;
  if (label.startsWith('Bấm ')) return `Người xem bấm ${label.slice(4)}`;
  return 'Giao diện tự gửi yêu cầu giải đoán';
}

function Detail({ s, back }: { s: StoredSession; back: string }) {
  const ming = mingOf(s.chart?.mingStars, s.chart?.mingBranch);
  return (
    <>
      <Link href={`/admin${back}`} className="adm-back">← Về sổ lá số</Link>
      <div className="adm-head">
        <div>
          <h1 className="adm-h1">{s.birth.name || 'Lá số không ghi tên'}</h1>
          <p className="adm-sub">
            {s.birth.gender === 'female' ? 'Nữ' : 'Nam'}, sinh ngày {birthDate(s.birth)}, giờ {CHI_VI[s.birth.hour] ?? '?'}
          </p>
        </div>
        <a href={`/api/admin/export-qa?id=${encodeURIComponent(s.id)}`} className="adm-btn adm-btn-quiet">Tải hỏi đáp (CSV)</a>
      </div>
      <div className="adm-detail">
        <section className="adm-thread" aria-label="Hỏi đáp với AI">
          {s.messages.map((m, i) =>
            m.role === 'user' ? (
              m.hidden ? (
                <div key={i} className="adm-step">{stepLabel(m.content)}</div>
              ) : (
                <article key={i} className="adm-msg adm-msg-user">
                  <div className="adm-msg-who">Người xem hỏi</div>
                  <div className="adm-msg-body">{m.content}</div>
                </article>
              )
            ) : (
              <article key={i} className="adm-msg">
                <div className="adm-msg-who">AI trả lời</div>
                <Answer text={m.content} />
              </article>
            ),
          )}
        </section>
        <aside className="adm-facts" aria-label="Thông tin lá số">
          <dl>
            <div><dt>Nơi sinh</dt><dd>{placeOf(s.birth.province, s.birth.city) || 'Không chọn'}</dd></div>
            <div><dt>Cung Mệnh</dt><dd>{ming.stars}, tại {ming.at}</dd></div>
            <div><dt>Cục</dt><dd>{JU_VI[s.chart?.ju] || s.chart?.ju || '—'}</dd></div>
            <div><dt>Câu tự hỏi</dt><dd>{s.asked}</dd></div>
            <div><dt>Lập lúc</dt><dd>{fmtTime(s.createdAt)}</dd></div>
            <div><dt>Hoạt động cuối</dt><dd>{fmtTime(s.updatedAt)}</dd></div>
          </dl>
        </aside>
      </div>
    </>
  );
}

function Overview({ metas }: { metas: SessionMeta[] }) {
  const now = Date.now();
  const today = dayKey(now);
  const yesterday = dayKey(now - DAY);
  const weekStart = dayKey(now - 6 * DAY);
  const count = (pred: (m: SessionMeta) => boolean) => metas.reduce((n, m) => n + (pred(m) ? 1 : 0), 0);

  const nToday = count(m => dayKey(m.createdAt) === today);
  const nYesterday = count(m => dayKey(m.createdAt) === yesterday);
  const nWeek = count(m => dayKey(m.createdAt) >= weekStart);
  const askedTotal = metas.reduce((n, m) => n + (m.asked || 0), 0);
  const askedSessions = count(m => m.asked > 0);

  // 14 ngày gần nhất
  const days = Array.from({ length: 14 }, (_, i) => dayKey(now - (13 - i) * DAY));
  const perDay = new Map<string, number>(days.map(d => [d, 0]));
  metas.forEach(m => { const k = dayKey(m.createdAt); if (perDay.has(k)) perDay.set(k, (perDay.get(k) || 0) + 1); });
  const maxDay = Math.max(1, ...perDay.values());

  // Giờ sinh theo 12 chi
  const hours = Array.from({ length: 12 }, () => 0);
  metas.forEach(m => { if (m.hour >= 0 && m.hour < 12) hours[m.hour] += 1; });
  const maxHour = Math.max(1, ...hours);
  const topHour = hours.indexOf(Math.max(...hours));

  const female = count(m => m.gender === 'female');
  const male = metas.length - female;
  const pct = (n: number) => (metas.length ? Math.round((n / metas.length) * 100) : 0);

  const byPlace = new Map<string, number>();
  metas.forEach(m => { if (m.province) byPlace.set(m.province, (byPlace.get(m.province) || 0) + 1); });
  const places = [...byPlace.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const maxPlace = Math.max(1, ...places.map(p => p[1]));

  return (
    <>
      <section className="adm-figures" aria-label="Số liệu chính">
        <div className="adm-figure"><b>{metas.length}</b><span>lá số đã lưu</span></div>
        <div className="adm-figure"><b>{nToday}</b><span>lập hôm nay <em>(hôm qua {nYesterday})</em></span></div>
        <div className="adm-figure"><b>{nWeek}</b><span>lập trong 7 ngày qua</span></div>
        <div className="adm-figure"><b>{askedTotal}</b><span>câu tự hỏi AI <em>(ở {askedSessions} lá số)</em></span></div>
      </section>

      <div className="adm-panels">
        <section className="adm-panel adm-panel-chart">
          <h2 className="adm-h2">Lá số mới theo ngày</h2>
          <p className="adm-note">14 ngày gần nhất, tính theo giờ Việt Nam. Cột vàng là hôm nay.</p>
          <div className="adm-bars adm-bars-main" role="img" aria-label={`Số lá số mới mỗi ngày trong 14 ngày: ${days.map(d => `${d.slice(8)}/${d.slice(5, 7)} có ${perDay.get(d)}`).join(', ')}`}>
            {days.map(d => {
              const n = perDay.get(d) || 0;
              return (
                <div key={d} className="adm-bar-col" data-today={d === today ? '' : undefined} data-zero={n === 0 ? '' : undefined}>
                  <span className="adm-bar-val">{n || ''}</span>
                  <div className="adm-bar-fill" style={{ height: `${Math.round((n / maxDay) * 100)}%` }} />
                </div>
              );
            })}
          </div>
          <div className="adm-bars adm-bars-axis" style={{ height: 'auto', paddingTop: 6 }} aria-hidden="true">
            {days.map(d => <div key={d} className="adm-bar-col"><span className="adm-bar-day">{d.slice(8)}/{d.slice(5, 7)}</span></div>)}
          </div>
        </section>

        <section className="adm-panel">
          <h2 className="adm-h2">Giờ sinh của người xem</h2>
          <p className="adm-note">Xếp theo vị trí 12 cung trên lá số. Ô càng đậm càng nhiều người.</p>
          <div className="adm-ring">
            {hours.map((n, h) => {
              const w = n / maxHour;
              return (
                <div
                  key={h}
                  className="adm-ring-cell"
                  data-strong={w > 0.55 ? '' : undefined}
                  style={{ gridRow: RING[h][0], gridColumn: RING[h][1], '--w': w.toFixed(3) } as CSSProperties}
                >
                  <b>{CHI_VI[h]}</b>
                  <span>{n}</span>
                </div>
              );
            })}
            <div className="adm-ring-mid">
              {metas.length ? <>Nhiều nhất<b>giờ {CHI_VI[topHour]}</b></> : 'Chưa có dữ liệu'}
            </div>
          </div>

          <div className="adm-split">
            <div className="adm-split-bar" role="img" aria-label={`Nam ${male}, nữ ${female}`}>
              <i style={{ width: `${pct(male)}%` }} /><i style={{ width: `${pct(female)}%` }} />
            </div>
            <div className="adm-split-legend">
              <span>Nam <b>{male}</b> ({pct(male)}%)</span>
              <span>Nữ <b>{female}</b> ({pct(female)}%)</span>
            </div>
          </div>

          {places.length > 0 && (
            <ul className="adm-rank" aria-label="Nơi sinh nhiều nhất">
              {places.map(([name, n]) => (
                <li key={name}>
                  <span className="adm-rank-name" style={{ '--w': `${Math.round((n / maxPlace) * 100)}%` } as CSSProperties}><span>{name}</span></span>
                  <b>{n}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

function Registry({ metas, all, f, page }: { metas: SessionMeta[]; all: SessionMeta[]; f: AdminFilter; page: number }) {
  const pages = Math.max(1, Math.ceil(metas.length / PAGE_SIZE));
  const cur = Math.min(page, pages);
  const rows = metas.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);
  const provinces = [...new Set(all.map(m => m.province).filter((p): p is string => !!p))].sort((a, b) => a.localeCompare(b, 'vi'));
  const filtered = hasFilter(f);

  return (
    <section aria-label="Sổ lá số">
      <div className="adm-head" style={{ marginBottom: 12 }}>
        <div>
          <h2 className="adm-h1" style={{ fontSize: 20 }}>Sổ lá số</h2>
          <p className="adm-sub">
            {filtered ? `${metas.length} trên ${all.length} lá số khớp bộ lọc` : `${all.length} lá số, mới hoạt động xếp trước`}
          </p>
        </div>
        {metas.length > 0 && (
          <div className="adm-actions">
            <DownloadSelected formId="adm-pick" />
            <a href={`/api/admin/export${filterQuery(f)}`} className="adm-btn adm-btn-quiet">Tải danh sách CSV ({metas.length} dòng)</a>
          </div>
        )}
      </div>

      <form method="get" action="/admin" className="adm-filters">
        <input type="search" name="q" defaultValue={f.q || ''} placeholder="Tìm tên, ngày sinh, nơi sinh" aria-label="Tìm tên, ngày sinh hoặc nơi sinh" />
        <select name="g" defaultValue={f.g || ''} aria-label="Giới tính">
          <option value="">Mọi giới tính</option>
          <option value="male">Nam</option>
          <option value="female">Nữ</option>
        </select>
        <select name="p" defaultValue={f.p || ''} aria-label="Nơi sinh">
          <option value="">Mọi nơi sinh</option>
          {provinces.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <select name="sort" defaultValue={f.sort || 'recent'} aria-label="Sắp xếp">
          <option value="recent">Mới hoạt động trước</option>
          <option value="created">Mới lập trước</option>
          <option value="asked">Hỏi nhiều trước</option>
        </select>
        <label className="adm-check">
          <input type="checkbox" name="asked" value="1" defaultChecked={f.asked === '1'} />
          Chỉ lá số có câu tự hỏi
        </label>
        <button type="submit" className="adm-btn">Lọc</button>
        {filtered && <Link href="/admin" className="adm-clear">Bỏ lọc</Link>}
      </form>

      {rows.length === 0 ? (
        <div className="adm-empty">
          {all.length === 0
            ? 'Chưa có lá số nào. Khi có người lập lá số và AI trả lời, lá số đó sẽ hiện ở đây.'
            : 'Không có lá số nào khớp bộ lọc. Thử bỏ bớt điều kiện hoặc bấm Bỏ lọc.'}
        </div>
      ) : (
        <form id="adm-pick" method="post" action="/api/admin/export-qa" className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th className="adm-tick-cell"><SelectAll formId="adm-pick" /></th>
                <th>Hoạt động cuối</th>
                <th>Tên</th>
                <th>Ngày sinh</th>
                <th>Giờ</th>
                <th>Giới tính</th>
                <th>Nơi sinh</th>
                <th>Cung Mệnh</th>
                <th className="num">Câu tự hỏi</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(m => {
                const ming = mingOf(m.mingStars, m.mingBranch);
                return (
                  <tr key={m.id}>
                    <td className="adm-tick-cell">
                      <input type="checkbox" name="id" value={m.id} className="adm-tick" aria-label={`Chọn lá số ${m.name || birthDate(m)}`} />
                    </td>
                    <td className="nowrap">
                      <Link href={`/admin${filterQuery(f, { id: m.id, page: cur > 1 ? cur : undefined })}`} className="adm-rowlink">{fmtTime(m.updatedAt)}</Link>
                    </td>
                    <td>{m.name || <span className="adm-dim">Không ghi tên</span>}</td>
                    <td className="nowrap">{birthDate(m)}</td>
                    <td className="nowrap">{CHI_VI[m.hour] ?? '?'}</td>
                    <td>{m.gender === 'female' ? 'Nữ' : 'Nam'}</td>
                    <td>{placeOf(m.province, m.city) || <span className="adm-dim">Không chọn</span>}</td>
                    <td>{ming.stars} <span className="adm-dim">tại {ming.at}</span></td>
                    <td className="num">{m.asked > 0 ? <span className="adm-pill">{m.asked}</span> : <span className="adm-dim">0</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </form>
      )}

      {pages > 1 && (
        <div className="adm-pager">
          <span>Trang {cur} trên {pages}</span>
          <nav aria-label="Phân trang">
            {cur > 1 ? <Link href={`/admin${filterQuery(f, { page: cur - 1 > 1 ? cur - 1 : undefined })}`}>Trang trước</Link> : <span className="off">Trang trước</span>}
            {cur < pages ? <Link href={`/admin${filterQuery(f, { page: cur + 1 })}`}>Trang sau</Link> : <span className="off">Trang sau</span>}
          </nav>
        </div>
      )}
    </section>
  );
}

type Params = { q?: string; g?: string; p?: string; asked?: string; sort?: string; page?: string; id?: string; err?: string };

export default async function AdminPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;

  if (!adminConfigured()) {
    return (
      <AuthScreen>
        <div className="adm-login">
          <h1>Chưa đặt mật khẩu quản trị</h1>
          <p>Trang này cần một mật khẩu trước khi dùng được. Đặt trên Vercel theo ba bước:</p>
          <ol className="adm-steps">
            <li>Mở project trên Vercel, vào phần biến môi trường (Environment Variables).</li>
            <li>Thêm biến <code className="adm-code">ADMIN_KEY</code>, giá trị là mật khẩu bạn chọn, ít nhất 8 ký tự.</li>
            <li>Bấm Redeploy rồi mở lại trang này.</li>
          </ol>
        </div>
      </AuthScreen>
    );
  }

  const jar = await cookies();
  if (!isAdmin(jar.get(ADMIN_COOKIE)?.value)) {
    return (
      <AuthScreen>
        <form method="post" action="/api/admin/login" className="adm-login">
          <h1>Đăng nhập quản trị</h1>
          <p>Nhập mật khẩu quản trị để mở sổ lá số.</p>
          <label htmlFor="pw">Mật khẩu</label>
          <input id="pw" name="password" type="password" required autoComplete="current-password" autoFocus />
          {sp.err === '1' && <div className="adm-error" role="alert">Sai mật khẩu. Kiểm tra lại rồi thử lần nữa.</div>}
          {sp.err === 'locked' && <div className="adm-error" role="alert">Sai quá nhiều lần. Thử lại sau 10 phút.</div>}
          <button type="submit" className="adm-btn">Đăng nhập</button>
        </form>
      </AuthScreen>
    );
  }

  if (!storeEnabled()) {
    return (
      <Shell authed>
        <div className="adm-empty">
          Chưa kết nối database nên chưa có gì để xem. Trên Vercel, vào tab Storage của project, kết nối database Redis
          của Upstash rồi Redeploy.
        </div>
      </Shell>
    );
  }

  const f: AdminFilter = { q: sp.q?.trim() || undefined, g: sp.g || undefined, p: sp.p || undefined, asked: sp.asked || undefined, sort: sp.sort || undefined };
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);

  try {
    if (sp.id) {
      const s = await getSession(sp.id);
      const back = filterQuery(f, { page: page > 1 ? page : undefined });
      return (
        <Shell authed>
          {s ? <Detail s={s} back={back} /> : (
            <>
              <Link href={`/admin${back}`} className="adm-back">← Về sổ lá số</Link>
              <div className="adm-empty">Không tìm thấy lá số này. Có thể bản ghi đã quá 180 ngày.</div>
            </>
          )}
        </Shell>
      );
    }

    const { metas, pending } = await loadIndex();
    const shown = applyFilters(metas, f);
    return (
      <Shell authed>
        <div className="adm-head">
          <div>
            <h1 className="adm-h1">Tổng quan</h1>
            <p className="adm-sub">Ai đang lập lá số và họ hỏi gì. Không lưu địa chỉ IP.</p>
          </div>
        </div>
        {pending > 0 && (
          <div className="adm-alert">
            Đang lập chỉ mục cho {pending} lá số cũ. Tải lại trang để thấy đủ; dữ liệu gốc vẫn nguyên vẹn.
          </div>
        )}
        <Overview metas={metas} />
        <Registry metas={shown} all={metas} f={f} page={page} />
      </Shell>
    );
  } catch (e) {
    return (
      <Shell authed>
        <div className="adm-empty">Không đọc được database: {e instanceof Error ? e.message : 'lỗi không rõ'}. Thử tải lại trang.</div>
      </Shell>
    );
  }
}
