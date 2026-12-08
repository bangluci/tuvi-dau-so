'use client';
import { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import BirthForm, { type BirthFormState } from '@/components/BirthForm';
import ChartBoard from '@/components/ChartBoard';
import InsightPanel from '@/components/InsightPanel';
import DipperCrest from '@/components/DipperCrest';
import { generateChart } from '@/lib/ziwei/algorithm';
import type { BirthInfo, ZiweiChart, Palace } from '@/lib/ziwei/types';
import { CHI_VI } from '@/lib/vi-names';

/** Dấu hiệu của trang: ngôi sao bốn cánh (sao Tử Vi) */
function Brand() {
  return (
    <span className="tv-brand">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 1.5 14.4 9.6 22.5 12l-8.1 2.4L12 22.5l-2.4-8.1L1.5 12l8.1-2.4Z" fill="currentColor" />
      </svg>
      <span>Tử Vi Đẩu Số</span>
    </span>
  );
}

function SiteFooter() {
  return (
    <footer className="tv-foot">
      <p>Lá số lập theo hệ phái Nghê Hải Hạ, dựa trên bộ máy mã nguồn mở ziwei-doushu. Nội dung luận giải chỉ để tham khảo.</p>
    </footer>
  );
}

/**
 * Trang lập lá số: màn nhập ngày giờ sinh, rồi màn lá số 12 cung kèm phần luận giải của AI.
 * Lá số tính ngay trên trình duyệt bằng generateChart(); phần luận giải gọi /api/interpret.
 */
export default function ChartApp() {
  const [chart, setChart] = useState<ZiweiChart | null>(null);
  const [ask, setAsk] = useState<{ palace: Palace; n: number } | null>(null);
  const [tab, setTab] = useState<'chart' | 'ai'>('chart');
  const [aiBusy, setAiBusy] = useState(false);
  // Giữ lại những gì đã nhập để khi bấm "Lập lá số khác" không phải nhập lại từ đầu
  const formRef = useRef<BirthFormState | undefined>(undefined);
  // Sang màn lá số thì đưa focus vào tiêu đề để bàn phím và trình đọc màn hình bắt đầu từ đó
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (chart) titleRef.current?.focus({ preventScroll: true });
  }, [chart]);

  // ── Chưa lập lá số: màn nhập ngày giờ sinh ──
  if (!chart) {
    return (
      <div className="tv-page">
        <div className="tv-sky" aria-hidden="true" />
        <header className="tv-top">
          <Brand />
          <span className="tv-top-note">Hệ phái Nghê Hải Hạ</span>
        </header>
        <main className="tv-main">
          <BirthForm
            initialData={formRef.current}
            onFormSave={data => { formRef.current = data; }}
            onSubmit={(info: BirthInfo) => {
              setChart(generateChart(info));
              setAsk(null);
              setTab('chart');
              window.scrollTo(0, 0);
            }}
            intro={
              <div className="tv-intro">
                <DipperCrest />
                <h1>Lập lá số Tử Vi</h1>
                <p>Nhập ngày giờ sinh dương lịch. Lá số 12 cung hiện ngay, kèm phần luận giải của AI về mệnh cách, tình cảm, sự nghiệp và tài vận.</p>
              </div>
            }
          />
          <p className="tv-notice">
            Thông tin bạn nhập và nội dung hỏi đáp với AI được lưu lại để thống kê và cải thiện dịch vụ.
          </p>
        </main>
        <SiteFooter />
      </div>
    );
  }

  // ── Đã lập: lá số + luận giải ──
  const info = chart.birthInfo;
  const orig = info.origInput;
  const birthDate = orig ? `${orig.day}/${orig.month}/${orig.year}` : `${info.day}/${info.month}/${info.year}`;
  const who = [
    info.gender === 'female' ? 'Nữ' : 'Nam',
    `sinh ${birthDate}`,
    `giờ ${CHI_VI[info.hour]}`,
    info.province || '',
  ].filter(Boolean).join(', ');

  return (
    <MotionConfig reducedMotion="user">
      <div className="tv-page">
        <div className="tv-sky" aria-hidden="true" />
        <header className="tv-top tv-top-chart">
          <Brand />
          <div className="tv-who">
            <h1 ref={titleRef} tabIndex={-1}>{info.name?.trim() || 'Lá số của bạn'}</h1>
            <span>{who}</span>
          </div>
          <button
            type="button"
            className="tv-btn"
            onClick={() => { setChart(null); setAsk(null); setAiBusy(false); window.scrollTo(0, 0); }}
          >
            Lập lá số khác
          </button>
        </header>

        {/* Màn hẹp: xem từng phần một */}
        <nav className="tv-tabs" aria-label="Chọn phần xem">
          <button type="button" aria-pressed={tab === 'chart'} onClick={() => setTab('chart')}>Lá số</button>
          <button type="button" aria-pressed={tab === 'ai'} onClick={() => setTab('ai')}>
            Luận giải{aiBusy ? <span className="tv-tabs-dot" aria-label="đang trả lời" /> : null}
          </button>
        </nav>

        <main className="tv-work" data-tab={tab}>
          <div className="tv-work-chart">
            <ChartBoard
              chart={chart}
              askBusy={aiBusy}
              onAskPalace={palace => {
                setAsk(a => ({ palace, n: (a?.n ?? 0) + 1 }));
                setTab('ai');
              }}
            />
            <button type="button" className="tv-btn tv-btn-gold tv-to-ai" onClick={() => { setTab('ai'); window.scrollTo(0, 0); }}>
              Đọc luận giải của AI
            </button>
          </div>
          <div className="tv-work-ai">
            <InsightPanel chart={chart} ask={ask} onBusyChange={setAiBusy} />
          </div>
        </main>
        <SiteFooter />
      </div>
    </MotionConfig>
  );
}
