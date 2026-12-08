'use client';
import { SI_HUA_TABLE } from '@/lib/ziwei/constants';
import { CAN_VI, TU_HOA_VI } from '@/lib/vi-names';
import type { ZiweiChart } from '@/lib/ziwei/types';

export type TimeView = 'mingpan' | 'daxian' | 'liunian';

interface TimeNavProps {
  chart: ZiweiChart;
  view: TimeView;
  liunianYear: number;
  onViewChange: (view: TimeView) => void;
  onYearChange: (year: number) => void;
}

/** 由年份计算天干索引 (0-9) */
export function getYearStemIndex(year: number): number {
  return ((year - 4) % 10 + 10) % 10;
}

/** 根据天干索引返回四化映射：starName → SiHua */
export function buildSiHuaOverlay(stemIndex: number): Record<string, string> {
  const stars = SI_HUA_TABLE[stemIndex];
  if (!stars) return {};
  return {
    [stars[0]]: '禄',
    [stars[1]]: '权',
    [stars[2]]: '科',
    [stars[3]]: '忌',
  };
}

const HOA_KEY: Record<string, string> = { '禄': 'loc', '权': 'quyen', '科': 'khoa', '忌': 'ky' };

/** Chọn lớp thời gian xem trên lá số: bản mệnh, đại hạn hiện tại, hoặc một năm (lưu niên) */
export default function TimeNav({
  chart,
  view,
  liunianYear,
  onViewChange,
  onYearChange,
}: TimeNavProps) {
  const currentDx = chart.daXians[chart.currentDaXianIndex];

  // Tứ hóa của lớp đang xem (theo can của cung đại hạn hoặc can của năm)
  const overlayInfo = ((): { stem: number; overlay: Record<string, string> } | null => {
    if (view === 'daxian' && currentDx) {
      const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
      return dxPalace ? { stem: dxPalace.stem, overlay: buildSiHuaOverlay(dxPalace.stem) } : null;
    }
    if (view === 'liunian') {
      const stem = getYearStemIndex(liunianYear);
      return { stem, overlay: buildSiHuaOverlay(stem) };
    }
    return null;
  })();

  const stepYear = (delta: number) => {
    onYearChange(liunianYear + delta);
    if (view !== 'liunian') onViewChange('liunian');
  };

  return (
    <div className="tv-time">
      <div className="tv-time-tabs" role="group" aria-label="Lớp thời gian trên lá số">
        <button type="button" className="tv-time-tab" aria-pressed={view === 'mingpan'} onClick={() => onViewChange('mingpan')}>
          Bản mệnh
        </button>
        <button type="button" className="tv-time-tab" aria-pressed={view === 'daxian'} onClick={() => onViewChange('daxian')}>
          {currentDx ? `Đại hạn ${currentDx.startAge}–${currentDx.endAge}` : 'Đại hạn'}
        </button>
        <div className="tv-time-year" data-active={view === 'liunian' ? '' : undefined}>
          <button type="button" className="tv-time-step" aria-label="Năm trước" onClick={() => stepYear(-1)}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="tv-time-tab" aria-pressed={view === 'liunian'} onClick={() => onViewChange('liunian')}>
            Năm {liunianYear}
          </button>
          <button type="button" className="tv-time-step" aria-label="Năm sau" onClick={() => stepYear(1)}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
      </div>

      {overlayInfo && (
        <p className="tv-time-hoa">
          <span>
            {view === 'daxian' ? 'Tứ hóa đại hạn' : `Tứ hóa năm ${liunianYear}`} (can {CAN_VI[overlayInfo.stem]}):
          </span>
          {(['禄', '权', '科', '忌'] as const).map(sh => {
            const starName = Object.keys(overlayInfo.overlay).find(k => overlayInfo.overlay[k] === sh);
            if (!starName) return null;
            return (
              <span key={sh} className="tv-time-hoa-item" data-hoa={HOA_KEY[sh]}>
                <span>{starName}</span> hóa {TU_HOA_VI[sh]}
              </span>
            );
          })}
        </p>
      )}
    </div>
  );
}
