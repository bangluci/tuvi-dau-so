'use client';
import { useState, useRef, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { ZiweiChart, Palace } from '@/lib/ziwei/types';
import { autoPromptLabel } from '@/lib/vi-names';
import type { TimeView } from './TimeNav';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  hidden?: boolean; // don't show user bubble for auto/topic messages
}

interface SelectedSiHua {
  starName: string;
  siHua: string;
  view: TimeView;
}

interface InsightPanelProps {
  chart: ZiweiChart;
  /** Người xem vừa bấm "Hỏi AI về cung này"; n tăng mỗi lần bấm */
  ask?: { palace: Palace; n: number } | null;
  /** Báo cho trang cha biết AI đang trả lời hay đã xong */
  onBusyChange?: (busy: boolean) => void;
  selectedSiHua?: SelectedSiHua | null;
}

const TOPICS = [
  { key: 'overview',     label: 'Mệnh cách' },
  { key: 'love',        label: 'Tình cảm' },
  { key: 'career',      label: 'Sự nghiệp' },
  { key: 'wealth',      label: 'Tài vận' },
  { key: 'health',      label: 'Sức khỏe' },
  { key: 'personality', label: 'Tính cách' },
] as const;

const TOPIC_PROMPTS: Record<string, string> = {
  overview: `请生成命格总览，按以下结构输出：

**【命格定性】**
用一句话概括这个命盘的核心格局与命主气质。

**【主星解读】**
命宫主星的核心特质，引用倪海厦原话或观点。

**【三方四正】**
财、官、迁三宫的联动分析及整体格局。

**【当前大限】**
当下大限运势方向与最值得关注的事项。

**【优势与注意】**
命盘天赋优势，以及需要注意的风险或功课。`,

  love: `请深度分析感情婚姻运，按以下结构输出：

**【感情格局】**
一句话定性感情命格。

**【夫妻宫分析】**
夫妻宫主星、四化，以及倪海厦体系的具体解读。

**【三方联动】**
相关宫位对感情的影响。

**【当前大限感情运】**
当下10年感情走向与关键节点。

**【实际建议】**
具体可行的感情建议。`,

  career: `请深度分析事业运，按以下结构输出：

**【事业格局】**
一句话定性事业命格，宜任职或宜创业。

**【官禄宫分析】**
官禄宫主星、四化，以及倪师对这种配置的判断。

**【财帛宫联动】**
财运与事业的关系，财路来源分析。

**【当前大限事业运】**
当下10年事业走向。

**【实际建议】**
适合的方向、行业与策略。`,

  wealth: `请深度分析财运，按以下结构输出：

**【财运格局】**
一句话定性财运模式，是主动财还是被动财。

**【财帛宫分析】**
财帛宫主星、四化，财富来源与流动模式。

**【田宅宫（财库）】**
积蓄能力与不动产运势分析。

**【当前大限财运】**
当下财运走向与注意事项。

**【理财建议】**
具体的财务建议。`,

  health: `请分析健康运势，按以下结构输出：

**【疾厄宫主星】**
疾厄宫星曜与健康含义。

**【主要风险】**
结合倪海厦子午流注理论，分析主要健康隐患与需关注的部位。

**【大限健康走势】**
当下健康趋势与关键时间段。

**【预防建议】**
具体注意事项与养生方向。`,

  personality: `请深度解析性格特质，按以下结构输出：

**【命宫主星性格】**
命宫主星的核心性格特质，引用倪师原话。

**【三方性格综合】**
财、官、迁三宫对性格的影响，全貌描绘。

**【人际关系模式】**
与他人互动方式、待人处世风格。

**【优势与人生课题】**
天赋优势，以及需要面对的人生功课。`,
};

const PALACE_ROLES: Record<string, string> = {
  '命宫':   '自我、性格、先天格局',
  '兄弟宫': '兄弟关系、合伙人',
  '夫妻宫': '感情关系、婚姻状态',
  '子女宫': '子女缘分、下属关系',
  '财帛宫': '财运来源、收入方式',
  '疾厄宫': '身体健康、意外',
  '迁移宫': '外出机遇、人际格局',
  '交友宫': '朋友圈、贵人、小人',
  '官禄宫': '事业成就、社会地位',
  '田宅宫': '不动产、家庭环境',
  '福德宫': '精神享受、内心福分',
  '父母宫': '父母关系、文书契约',
};

/** Chữ đậm **...** trong một dòng */
function inline(t: string, k: string | number): ReactNode[] {
  return t.split(/\*\*(.+?)\*\*/).map((part, j) => (j % 2 ? <strong key={`${k}-${j}`}>{part}</strong> : <span key={`${k}-${j}`}>{part}</span>));
}

/** Câu trả lời của AI: tiêu đề **【...】** hoặc ##, gạch đầu dòng, chữ đậm */
function AiContent({ text }: { text: string }) {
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
    if (head) { flush(i); blocks.push(<h3 key={i}>{head[1].replace(/\*\*/g, '')}</h3>); }
    else if (bullet) list.push(bullet[1]);
    else if (!line || /^-{3,}$/.test(line)) flush(i);
    else { flush(i); blocks.push(<p key={i}>{inline(line.replace(/^\*([^*].*)\*$/, '$1'), i)}</p>); }
  });
  flush('end');
  return <div className="tv-ai-text">{blocks}</div>;
}

/** Nhãn của câu trả lời cho một yêu cầu tự động (bấm mục, bấm cung) */
function answerLabel(prompt: string): string {
  const label = autoPromptLabel(prompt);
  if (label.startsWith('Tab ')) return label.slice(4);
  if (label.startsWith('Bấm cung ')) return `Cung ${label.slice(9)}`;
  if (label === 'Bấm Tứ Hóa') return 'Tứ hóa';
  return '';
}

export default function InsightPanel({ chart, ask, onBusyChange, selectedSiHua }: InsightPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string>('overview');
  const messagesRef = useRef<Message[]>([]); // always-current copy for closures
  const loadingRef = useRef(false);
  const autoLoaded = useRef(false);
  const lastPalaceBranch = useRef<number | undefined>(undefined);
  const lastSiHuaKey = useRef<string | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Mã phiên ngẫu nhiên cho mỗi lần lập lá số (không cần đăng nhập), để gom hỏi đáp của cùng một lá số
  const sessionIdRef = useRef('');

  // Keep refs in sync
  useEffect(() => { messagesRef.current = messages; }, [messages]);
  useEffect(() => {
    loadingRef.current = loading;
    onBusyChange?.(loading);
  }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Khi có lượt mới: đưa đầu câu hỏi / câu trả lời mới lên đầu khung, rồi để người xem tự cuộn theo tốc độ đọc
  const lastCount = useRef(0);
  useEffect(() => {
    const grew = messages.length > lastCount.current;
    lastCount.current = messages.length;
    const box = scrollRef.current;
    if (!grew || !box || box.offsetParent === null) return;
    const items = box.querySelectorAll<HTMLElement>('[data-msg]');
    let el = items[items.length - 1];
    if (!el) return;
    const prev = items[items.length - 2];
    if (el.dataset.msg === 'a' && prev?.dataset.msg === 'q') el = prev;
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    if (getComputedStyle(box).overflowY !== 'visible') {
      // Khung tự cuộn (màn rộng): chừa chỗ dưới lượt mới để đầu lượt lên được sát mép trên
      box.style.setProperty('--tv-room', `${Math.max(0, box.clientHeight - 40)}px`);
      const target = el;
      requestAnimationFrame(() => box.scrollTo({ top: target.offsetTop - 12, behavior }));
    } else if (messages.length > 2) {
      el.scrollIntoView({ block: 'start', behavior });
    }
  }, [messages.length]);

  // Auto-generate 命格总览 on mount
  useEffect(() => {
    if (autoLoaded.current) return;
    autoLoaded.current = true;
    sendMessage(TOPIC_PROMPTS.overview, true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Người xem bấm "Hỏi AI về cung này"
  useEffect(() => {
    const selectedPalace = ask?.palace;
    if (!selectedPalace || loadingRef.current) return;
    // Vừa hỏi đúng cung này xong thì không hỏi lại (đỡ tốn lượt): câu trả lời vẫn nằm cuối khung
    if (selectedPalace.branch === lastPalaceBranch.current) return;
    lastPalaceBranch.current = selectedPalace.branch;

    const majorStars = selectedPalace.stars.filter(s => s.type === 'major');
    const starDesc = majorStars.length > 0
      ? majorStars.map(s => `${s.name}${s.siHua ? '化' + s.siHua : ''}`).join('、')
      : '空宫（借对宫）';
    // Tên cung từ bộ máy có khi không kèm chữ 宫 (财帛 / 财帛宫)
    const role = PALACE_ROLES[selectedPalace.name] ?? PALACE_ROLES[`${selectedPalace.name}宫`] ?? '';

    const prompt = `请重点分析【${selectedPalace.name}】（主管：${role}），该宫主星为${starDesc}，按以下结构输出：

**【宫位定性】**
${selectedPalace.name}在命盘中的意义，以及这种星曜配置的整体判断。

**【主星解读】**
主星在此宫的倪海厦体系解读，引用具体观点。

**【三方四正联动】**
三方四正宫位对此宫的影响。

**【实际建议】**
基于此宫的具体建议。`;

    sendMessage(prompt, true);
  }, [ask?.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // 注入四化飞化分析
  useEffect(() => {
    if (!selectedSiHua) return;
    const key = `${selectedSiHua.starName}-${selectedSiHua.siHua}-${selectedSiHua.view}`;
    if (key === lastSiHuaKey.current) return;
    lastSiHuaKey.current = key;

    // 找出该星所在宫位
    const palaceOfStar = chart.palaces.find(p =>
      p.stars.some(s => s.name === selectedSiHua.starName)
    );
    const palaceName = palaceOfStar?.name ?? '未知宫位';
    const viewLabel = selectedSiHua.view === 'daxian' ? '大限' : '流年';

    const prompt = `请分析【${viewLabel}${selectedSiHua.starName}化${selectedSiHua.siHua}】的飞化影响，按以下结构输出：

**【化${selectedSiHua.siHua}基本含义】**
化${selectedSiHua.siHua}在倪海厦体系中的核心含义，以及${selectedSiHua.starName}化${selectedSiHua.siHua}的特殊含义。

**【落宫影响】**
${selectedSiHua.starName}化${selectedSiHua.siHua}落在【${palaceName}】，该宫主管的领域受到何种影响，倪师如何解读。

**【三方四正飞化路径】**
化${selectedSiHua.siHua}入${palaceName}后，对其三方四正（对宫、两个三合宫）的联动影响。

**【当前运势影响】**
在${viewLabel}时间维度下，此化${selectedSiHua.siHua}对命主近期运势的具体影响。

**【实际建议】**
基于此四化的具体可操作建议。`;

    sendMessage(prompt, true);
  }, [selectedSiHua]); // eslint-disable-line react-hooks/exhaustive-deps

  const streamResponse = async (apiMessages: { role: 'user' | 'assistant'; content: string; hidden?: boolean }[]) => {
    try {
      if (!sessionIdRef.current) {
        sessionIdRef.current = typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      }
      const res = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chart, messages: apiMessages, sessionId: sessionIdRef.current }),
      });
      if (res.status === 404) throw new Error('api-missing');
      if (!res.ok) throw new Error('request-failed');
      if (!res.body) throw new Error('no-stream');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = '';

      setMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6);
          if (data === '[DONE]') break;
          try {
            const delta = JSON.parse(data).delta?.text ?? '';
            assistantText += delta;
            setMessages(prev => {
              const updated = [...prev];
              updated[updated.length - 1] = { role: 'assistant', content: assistantText };
              return updated;
            });
          } catch { /* skip */ }
        }
      }
    } catch (e) {
      const missing = e instanceof Error && e.message === 'api-missing';
      setMessages(prev => {
        const text = missing
          ? 'Trang này chưa bật phần luận giải AI.'
          : 'Chưa lấy được luận giải. Kiểm tra kết nối mạng rồi bấm lại mục bạn muốn xem.';
        // Nếu ô trả lời còn trống thì điền lỗi vào đó, không tạo thêm ô mới
        const last = prev[prev.length - 1];
        if (last && last.role === 'assistant' && !last.content) return [...prev.slice(0, -1), { role: 'assistant', content: text }];
        return [...prev, { role: 'assistant', content: text }];
      });
    } finally {
      setLoading(false);
      loadingRef.current = false;
    }
  };

  const sendMessage = (text: string, hidden = false) => {
    if (!text.trim() || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);

    const userMsg: Message = { role: 'user', content: text, hidden };
    // Capture current messages synchronously via ref (avoids stale closure)
    const apiMessages = [...messagesRef.current, userMsg].map(m => ({
      role: m.role,
      content: m.content,
      ...(m.hidden ? { hidden: true } : {}),
    }));

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    streamResponse(apiMessages);
  };

  const handleTopicClick = (topicKey: string) => {
    if (loadingRef.current) return;
    lastPalaceBranch.current = undefined;
    setActiveTopic(topicKey);
    sendMessage(TOPIC_PROMPTS[topicKey], true);
  };

  const handleSend = () => {
    if (input.trim()) lastPalaceBranch.current = undefined;
    sendMessage(input);
  };

  return (
    <section className="tv-ai" aria-label="Luận giải bằng AI">
      <header className="tv-ai-head">
        <h2>Luận giải</h2>
        <p>AI đọc lá số theo hệ phái Nghê Hải Hạ. Mỗi lần bấm một mục là một lượt hỏi.</p>
        <div className="tv-ai-topics" role="group" aria-label="Chủ đề luận giải">
          {TOPICS.map(t => (
            <button
              key={t.key}
              type="button"
              className="tv-ai-topic"
              aria-pressed={activeTopic === t.key}
              disabled={loading}
              onClick={() => handleTopicClick(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <div ref={scrollRef} className="tv-ai-thread" role="log" aria-live="polite" aria-busy={loading}>
        {messages.length === 0 && (
          <p className="tv-ai-wait" role="status">Đang luận giải mệnh cách<span className="tv-dots" aria-hidden="true"><i /><i /><i /></span></p>
        )}

        {messages.map((msg, i) => {
          if (msg.role === 'user') {
            if (msg.hidden) return null;
            return <div key={i} className="tv-ai-q" data-msg="q">{msg.content}</div>;
          }
          const prev = messages[i - 1];
          const label = prev && prev.role === 'user' && prev.hidden ? answerLabel(prev.content) : '';
          const waiting = loading && i === messages.length - 1;
          return (
            <article key={i} className="tv-ai-a" data-msg="a">
              {label && <div className="tv-ai-a-label">{label}</div>}
              {msg.content
                ? <AiContent text={msg.content} />
                : <p className="tv-ai-wait" role="status">Đang luận giải<span className="tv-dots" aria-hidden="true"><i /><i /><i /></span></p>}
              {waiting && msg.content && <span className="tv-ai-caret" aria-hidden="true" />}
            </article>
          );
        })}
      </div>

      <form className="tv-ai-ask" onSubmit={e => { e.preventDefault(); handleSend(); }}>
        <input
          type="text"
          className="tv-input"
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Hỏi thêm, ví dụ: Năm nay có nên đổi việc không?"
          aria-label="Câu hỏi cho AI"
          maxLength={500}
          disabled={loading}
        />
        <button type="submit" className="tv-btn tv-btn-gold" disabled={loading || !input.trim()}>Hỏi</button>
      </form>
      <p className="tv-ai-foot">Nội dung luận giải chỉ để tham khảo.</p>
    </section>
  );
}
