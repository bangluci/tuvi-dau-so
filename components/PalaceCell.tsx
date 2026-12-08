'use client';
import { motion } from 'framer-motion';
import type { Palace, Star } from '@/lib/ziwei/types';
import { BRIGHT_VI, CAN_VI, CHI_VI, TU_HOA_VI, palaceVi } from '@/lib/vi-names';

interface ShierShenDisplay {
  boshi: string;
  jiangQian: string;
  suiQian: string;
}

interface PalaceCellProps {
  palace: Palace;
  shierShen?: ShierShenDisplay;
  onClick?: () => void;
  onStarClick?: (star: Star) => void;
  isSelected?: boolean;
  isSanFang?: boolean;
  delay?: number;
  /** Tứ hóa chồng thêm (đại hạn / lưu niên): tên sao → loại hóa */
  overlayStarSiHua?: Record<string, string>;
  /** Nhãn của lớp chồng: "Hạn" (đại hạn) hoặc "Năm" (lưu niên) */
  overlayLabel?: string;
  onSiHuaClick?: (starName: string, siHua: string) => void;
}

const HOA_KEY: Record<string, string> = { '禄': 'loc', '权': 'quyen', '科': 'khoa', '忌': 'ky' };

/** Nhãn tứ hóa: Lộc / Quyền / Khoa / Kỵ. Lớp chồng của đại hạn, lưu niên có viền đứt và tiền tố. */
function HoaBadge({ siHua, overlayLabel }: { siHua: string; overlayLabel?: string }) {
  return (
    <span className="tv-hoa" data-hoa={HOA_KEY[siHua]} data-overlay={overlayLabel ? '' : undefined}>
      {overlayLabel ? `${overlayLabel} ` : ''}{TU_HOA_VI[siHua] || siHua}
    </span>
  );
}

export default function PalaceCell({
  palace, onClick, isSelected, isSanFang, delay = 0,
  overlayStarSiHua, overlayLabel, shierShen,
}: PalaceCellProps) {
  const { branch, stem, name, stars, daXianAge, isCurrentDaXian, isMingGong, isShenGong } = palace;

  const majorStars = stars.filter(s => s.type === 'major');
  const auxStars = stars.filter(s => s.type !== 'major');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.4, delay, ease: 'easeOut' }}
      className="tv-cell"
      role="button"
      tabIndex={0}
      aria-pressed={!!isSelected}
      data-selected={isSelected ? '' : undefined}
      data-sanfang={isSanFang ? '' : undefined}
      data-current={isCurrentDaXian ? '' : undefined}
      data-menh={isMingGong ? '' : undefined}
      onClick={onClick}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); }
      }}
    >
      <div className="tv-cell-head">
        <span className="tv-cell-name">{palaceVi(name)}</span>
        {isShenGong && <span className="tv-tag" data-kind="than">Thân</span>}
        {daXianAge && <span className="tv-cell-age">{daXianAge[0]}–{daXianAge[1]}</span>}
      </div>

      <div className="tv-cell-major">
        {majorStars.length === 0 && <span className="tv-cell-empty">Vô chính diệu</span>}
        {majorStars.map(star => {
          const overlay = overlayStarSiHua?.[star.name];
          return (
            <div key={star.name} className="tv-star-major" data-bright={star.brightness || 'normal'}>
              <span className="tv-star-name">{star.name}</span>
              {star.brightnessRaw && <span className="tv-star-lv">{BRIGHT_VI[star.brightnessRaw] || ''}</span>}
              {star.siHua && <HoaBadge siHua={star.siHua} />}
              {overlay && <HoaBadge siHua={overlay} overlayLabel={overlayLabel} />}
            </div>
          );
        })}
      </div>

      {auxStars.length > 0 && (
        <div className="tv-cell-aux">
          {auxStars.map(s => {
            const overlay = overlayStarSiHua?.[s.name];
            return (
              <span key={s.name} className="tv-star-aux" data-type={s.type}>
                <span>{s.name}</span>
                {s.siHua && <HoaBadge siHua={s.siHua} />}
                {overlay && <HoaBadge siHua={overlay} overlayLabel={overlayLabel} />}
              </span>
            );
          })}
        </div>
      )}
      {auxStars.length > 0 && <div className="tv-cell-more">+{auxStars.length} sao</div>}

      <div className="tv-cell-foot">
        {shierShen && (
          <span className="tv-cell-shen">
            <span data-shier-shen="boshi">{shierShen.boshi}</span>
            <span data-shier-shen="jiangQian">{shierShen.jiangQian}</span>
            <span data-shier-shen="suiQian">{shierShen.suiQian}</span>
          </span>
        )}
        <span className="tv-cell-ganzhi">{CAN_VI[stem]} {CHI_VI[branch]}</span>
      </div>
    </motion.div>
  );
}
