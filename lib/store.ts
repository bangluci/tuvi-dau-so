/**
 * Lưu phiên xem lá số (thông tin lá số + hỏi đáp với AI) vào Redis của Upstash qua REST.
 * Biến môi trường do Vercel Marketplace (Upstash for Redis) tự thêm:
 *   KV_REST_API_URL, KV_REST_API_TOKEN  (hoặc UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN)
 * Chưa có biến môi trường thì mọi hàm ở đây bỏ qua, web vẫn chạy bình thường.
 * Không lưu địa chỉ IP.
 */

export interface StoredMessage {
  role: 'user' | 'assistant';
  content: string;
  /** Câu lệnh tự động của giao diện (bấm tab, bấm cung), không phải người dùng gõ */
  hidden?: boolean;
}

export interface StoredBirth {
  year: number;
  month: number;
  day: number;
  /** Chỉ số địa chi của giờ sinh: 0 = Tý … 11 = Hợi */
  hour: number;
  gender: 'male' | 'female';
  name?: string;
  province?: string;
  city?: string;
}

export interface StoredSession {
  id: string;
  createdAt: number;
  updatedAt: number;
  birth: StoredBirth;
  /** Tóm tắt lá số: chi của cung Mệnh, chính tinh cung Mệnh (tên gốc), tên cục (gốc) */
  chart: { mingBranch: number; mingStars: string[]; ju: string };
  messages: StoredMessage[];
  /** Số câu người dùng tự gõ */
  asked: number;
}

/**
 * Bản tóm tắt của một phiên, dùng cho trang quản trị (danh sách, tìm kiếm, thống kê).
 * Đây là chỉ mục dựng từ bản ghi đầy đủ; bản ghi đầy đủ (tv:s:<id>) không bị đụng tới.
 */
export interface SessionMeta {
  id: string;
  createdAt: number;
  updatedAt: number;
  name?: string;
  year: number; month: number; day: number; hour: number;
  gender: 'male' | 'female';
  province?: string;
  city?: string;
  asked: number;
  mingBranch: number;
  mingStars: string[];
  ju: string;
}

const KEY = (id: string) => `tv:s:${id}`;
const INDEX = 'tv:sessions';
const META = 'tv:meta';
const TTL_SECONDS = 180 * 24 * 3600; // giữ 180 ngày
const MAX_SESSIONS = 2000;      // quá số này thì xóa phiên cũ nhất
const MAX_MESSAGES = 80;
const MAX_CHARS = 12000;
const MAX_SESSION_BYTES = 120_000; // trần dung lượng mỗi phiên, để database miễn phí không bị đầy

function conn() {
  const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').replace(/\/+$/, '');
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  return url && token ? { url, token } : null;
}

export function storeEnabled(): boolean {
  return conn() !== null;
}

async function pipeline(cmds: (string | number)[][]): Promise<unknown[]> {
  const c = conn();
  if (!c) throw new Error('store not configured');
  const res = await fetch(`${c.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${c.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`redis HTTP ${res.status}`);
  const data = (await res.json()) as { result?: unknown; error?: string }[];
  return data.map(d => {
    if (d.error) throw new Error(`redis: ${d.error}`);
    return d.result;
  });
}

function toMeta(s: StoredSession): SessionMeta {
  return {
    id: s.id, createdAt: s.createdAt, updatedAt: s.updatedAt,
    name: s.birth?.name,
    year: s.birth?.year ?? 0, month: s.birth?.month ?? 0, day: s.birth?.day ?? 0, hour: s.birth?.hour ?? 0,
    gender: s.birth?.gender === 'female' ? 'female' : 'male',
    province: s.birth?.province, city: s.birth?.city,
    asked: s.asked ?? (s.messages || []).filter(m => m.role === 'user' && !m.hidden).length,
    mingBranch: s.chart?.mingBranch ?? 0, mingStars: s.chart?.mingStars ?? [], ju: s.chart?.ju ?? '',
  };
}

function parse(raw: unknown): StoredSession | null {
  if (typeof raw !== 'string') return null;
  try { return JSON.parse(raw) as StoredSession; } catch { return null; }
}

/** Ghi (hoặc cập nhật) một phiên. Lỗi lưu trữ không được làm hỏng câu trả lời cho người dùng. */
export async function saveSession(input: Omit<StoredSession, 'createdAt' | 'updatedAt' | 'asked'>): Promise<void> {
  if (!storeEnabled()) return;
  try {
    const now = Date.now();
    const [old] = await pipeline([['GET', KEY(input.id)]]);
    let messages: StoredMessage[] = input.messages.slice(-MAX_MESSAGES).map(m => ({
      role: m.role,
      content: String(m.content || '').slice(0, MAX_CHARS),
      ...(m.hidden ? { hidden: true } : {}),
    }));
    // Phiên quá dài thì bỏ bớt tin cũ nhất
    while (messages.length > 2 && JSON.stringify(messages).length > MAX_SESSION_BYTES) messages = messages.slice(2);
    const session: StoredSession = {
      ...input,
      messages,
      createdAt: parse(old)?.createdAt ?? now,
      updatedAt: now,
      asked: messages.filter(m => m.role === 'user' && !m.hidden).length,
    };
    const res = await pipeline([
      ['SET', KEY(input.id), JSON.stringify(session), 'EX', TTL_SECONDS],
      ['ZADD', INDEX, now, input.id],
      ['ZRANGE', INDEX, 0, -(MAX_SESSIONS + 1)],
      ['HSET', META, input.id, JSON.stringify(toMeta(session))],
    ]);
    const stale = (res[2] as string[] | null) || [];
    if (stale.length) {
      await pipeline([['DEL', ...stale.map(KEY)], ['ZREM', INDEX, ...stale], ['HDEL', META, ...stale]]);
    }
  } catch (e) {
    console.error('[store] save failed', e instanceof Error ? e.message : e);
  }
}

export async function listSessions(offset: number, limit: number): Promise<{ total: number; sessions: StoredSession[] }> {
  const [ids, total] = (await pipeline([
    ['ZREVRANGE', INDEX, offset, offset + limit - 1],
    ['ZCARD', INDEX],
  ])) as [string[], number];
  if (!ids?.length) return { total: Number(total) || 0, sessions: [] };
  const [raws] = (await pipeline([['MGET', ...ids.map(KEY)]])) as [unknown[]];
  return { total: Number(total) || 0, sessions: raws.map(parse).filter((s): s is StoredSession => s !== null) };
}

export async function getSession(id: string): Promise<StoredSession | null> {
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) return null;
  const [raw] = await pipeline([['GET', KEY(id)]]);
  return parse(raw);
}

/** Đọc nhiều phiên một lượt (chỉ đọc). Mã không hợp lệ hoặc đã hết hạn thì bỏ qua. */
export async function getSessions(ids: string[]): Promise<StoredSession[]> {
  const ok = [...new Set(ids)].filter(id => /^[A-Za-z0-9_-]{8,64}$/.test(id));
  const out: StoredSession[] = [];
  for (let i = 0; i < ok.length; i += 50) {
    const [raws] = await pipeline([['MGET', ...ok.slice(i, i + 50).map(KEY)]]);
    for (const raw of (raws as unknown[]) || []) {
      const s = parse(raw);
      if (s) out.push(s);
    }
  }
  return out;
}

/**
 * Toàn bộ bản tóm tắt, mới nhất trước. Chỉ đọc bản ghi đầy đủ và GHI THÊM vào chỉ mục tv:meta;
 * không sửa, không xóa bản ghi phiên nào. Phiên lưu từ trước khi có chỉ mục được bổ sung dần
 * (tối đa 240 phiên mỗi lần tải trang); `pending` là số phiên còn chờ.
 */
export async function loadIndex(): Promise<{ metas: SessionMeta[]; pending: number }> {
  const [zflat, hflat] = (await pipeline([
    ['ZREVRANGE', INDEX, 0, -1, 'WITHSCORES'],
    ['HGETALL', META],
  ])) as [string[] | null, string[] | null];

  const order: { id: string; score: number }[] = [];
  for (let i = 0; i + 1 < (zflat?.length ?? 0); i += 2) order.push({ id: zflat![i], score: Number(zflat![i + 1]) });

  const metaById = new Map<string, SessionMeta>();
  for (let i = 0; i + 1 < (hflat?.length ?? 0); i += 2) {
    try { metaById.set(hflat![i], JSON.parse(hflat![i + 1]) as SessionMeta); } catch { /* bỏ qua dòng hỏng */ }
  }

  // Phiên chưa có tóm tắt, hoặc tóm tắt cũ hơn lần hoạt động cuối
  let missing = order.filter(o => { const m = metaById.get(o.id); return !m || m.updatedAt < o.score; }).map(o => o.id);
  const BATCH = 40, MAX_BATCHES = 6;
  for (let b = 0; b < MAX_BATCHES && missing.length; b++) {
    const ids = missing.slice(0, BATCH);
    missing = missing.slice(BATCH);
    const [raws] = (await pipeline([['MGET', ...ids.map(KEY)]])) as [unknown[]];
    const writes: (string | number)[] = [];
    raws.forEach((raw, i) => {
      const sess = parse(raw);
      if (!sess) { metaById.delete(ids[i]); return; } // bản ghi đã hết hạn: không hiển thị, không xóa gì
      const m = toMeta({ ...sess, id: ids[i] });
      metaById.set(ids[i], m);
      writes.push(ids[i], JSON.stringify(m));
    });
    if (writes.length) await pipeline([['HSET', META, ...writes]]);
  }

  const pendingSet = new Set(missing);
  const metas = order.filter(o => !pendingSet.has(o.id)).map(o => metaById.get(o.id)).filter((m): m is SessionMeta => !!m);
  return { metas, pending: missing.length };
}
