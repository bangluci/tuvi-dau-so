'use client';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { ZiweiChart, Palace, Star } from '@/lib/ziwei/types';
import { boshiShenName, jiangQianShenName, suiQianShenName } from '@/lib/ziwei/shier-shen';
import PalaceCell from './PalaceCell';
import TimeNav, { type TimeView, getYearStemIndex, buildSiHuaOverlay } from './TimeNav';
import { CAN_VI, CHI_VI, JU_VI, YIN_YANG_VI, BRIGHT_VI, TU_HOA_VI, palaceVi, palaceMeaning } from '@/lib/vi-names';

interface ChartBoardProps {
  chart: ZiweiChart;
  onStarSelect?: (star: Star, palace: Palace) => void;
  onPalaceSelect?: (palace: Palace) => void;
  onSiHuaClick?: (starName: string, siHua: string, view: TimeView) => void;
  /** Người xem bấm "Hỏi AI về cung này" */
  onAskPalace?: (palace: Palace) => void;
  /** AI đang trả lời lượt khác: tạm khóa nút hỏi */
  askBusy?: boolean;
}

const BRANCH_GRID_POS: Record<number, [number, number]> = {
  5: [1, 1], 6: [1, 2], 7: [1, 3], 8: [1, 4],
  4: [2, 1], 9: [2, 4],
  3: [3, 1], 10: [3, 4],
  2: [4, 1], 1: [4, 2], 0: [4, 3], 11: [4, 4],
};

// 每个地支宫位在网格中的中心坐标（百分比）
const BRANCH_SVG_POS: Record<number, [number, number]> = {
  5: [12.5, 12.5], 6: [37.5, 12.5], 7: [62.5, 12.5], 8: [87.5, 12.5],
  4: [12.5, 37.5],                                      9: [87.5, 37.5],
  3: [12.5, 62.5],                                     10: [87.5, 62.5],
  2: [12.5, 87.5], 1: [37.5, 87.5], 0: [62.5, 87.5], 11: [87.5, 87.5],
};

// 绕盘面顺时针排列（用于三方四正四边形排序）
const CLOCKWISE_INDEX: Record<number, number> = {
  5: 0, 6: 1, 7: 2, 8: 3,
  9: 4, 10: 5,
  11: 6, 0: 7, 1: 8, 2: 9,
  3: 10, 4: 11,
};

function sortClockwise(branches: number[]): number[] {
  return [...branches].sort((a, b) => CLOCKWISE_INDEX[a] - CLOCKWISE_INDEX[b]);
}

/** 三方四正：本宫 + 对宫 + 两个三合宫 */
function getSanFangSiZheng(branch: number): [number, number, number, number] {
  return [
    branch,
    (branch + 6) % 12,   // 对宫
    (branch + 4) % 12,   // 三合1
    (branch + 8) % 12,   // 三合2
  ];
}

const ANIMATION_ORDER = [5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4];

export default function ChartBoard({ chart, onStarSelect, onPalaceSelect, onSiHuaClick, onAskPalace, askBusy }: ChartBoardProps) {
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [timeView, setTimeView] = useState<TimeView>('mingpan');
  const [liunianYear, setLiunianYear] = useState<number>(new Date().getFullYear());

  const palaceMap: Record<number, Palace> = {};
  chart.palaces.forEach(p => { palaceMap[p.branch] = p; });

  // 计算当前叠加四化数据（大限或流年）
  const currentDx = chart.daXians[chart.currentDaXianIndex];
  const overlayData: Record<string, string> = (() => {
    if (timeView === 'daxian' && currentDx) {
      const dxPalace = chart.palaces.find(p => p.branch === currentDx.palaceBranch);
      if (dxPalace) return buildSiHuaOverlay(dxPalace.stem);
    }
    if (timeView === 'liunian') {
      return buildSiHuaOverlay(getYearStemIndex(liunianYear));
    }
    return {};
  })();
  const overlayLabel = timeView === 'daxian' ? 'Hạn' : timeView === 'liunian' ? 'Năm' : undefined;

  // 十二神煞只在展示层计算：岁前/将前按当前视图支，博士始终按生年干与性别。
  const shierShenAnchor = timeView === 'liunian'
    ? (((liunianYear - 4) % 12) + 12) % 12
    : timeView === 'daxian' && currentDx
    ? currentDx.palaceBranch
    : chart.lunarInfo.yearBranch;

  const handlePalaceClick = (branch: number) => {
    const isDeselecting = selectedBranch === branch;
    setSelectedBranch(prev => prev === branch ? null : branch);
    if (!isDeselecting) {
      const palace = palaceMap[branch];
      if (palace) onPalaceSelect?.(palace);
    }
  };

  // 三方四正
  const sanFangBranches = selectedBranch !== null ? getSanFangSiZheng(selectedBranch) : null;
  const sanFangSet = sanFangBranches ? new Set(sanFangBranches) : null;

  const { birthInfo, lunarInfo } = chart;
  const orig = birthInfo.origInput;
  const solarDate = orig ? `${orig.day}/${orig.month}/${orig.year}` : `${birthInfo.day}/${birthInfo.month}/${birthInfo.year}`;
  const lunarDate = `${lunarInfo.lunarDay}/${Math.abs(lunarInfo.lunarMonth)}${lunarInfo.isLeapMonth ? ' nhuận' : ''}`;
  const selected = selectedBranch !== null ? palaceMap[selectedBranch] : null;

  return (
    <div className="tv-chart">
      <TimeNav
        chart={chart}
        view={timeView}
        liunianYear={liunianYear}
        onViewChange={setTimeView}
        onYearChange={setLiunianYear}
      />

      {/* Lá số 4×4: 12 cung quanh thiên bàn */}
      <div className="tv-grid">
        {ANIMATION_ORDER.map((branch, i) => {
          const [row, col] = BRANCH_GRID_POS[branch];
          const palace = palaceMap[branch];
          if (!palace) return null;
          return (
            <div key={branch} className="tv-grid-slot" style={{ gridRow: row, gridColumn: col }}>
              <PalaceCell
                palace={palace}
                shierShen={{
                  boshi: boshiShenName(chart.lunarInfo.yearStem, chart.birthInfo.gender, branch),
                  jiangQian: jiangQianShenName(shierShenAnchor, branch),
                  suiQian: suiQianShenName(shierShenAnchor, branch),
                }}
                onClick={() => handlePalaceClick(branch)}
                onStarClick={(star) => onStarSelect?.(star, palace)}
                isSelected={selectedBranch === branch}
                isSanFang={!!(sanFangSet?.has(branch) && selectedBranch !== branch)}
                delay={i * 0.03}
                overlayStarSiHua={Object.keys(overlayData).length > 0 ? overlayData : undefined}
                overlayLabel={overlayLabel}
                onSiHuaClick={(starName, siHua) => onSiHuaClick?.(starName, siHua, timeView)}
              />
            </div>
          );
        })}

        {/* Thiên bàn: thông tin người xem */}
        <div className="tv-center" style={{ gridRow: '2 / 4', gridColumn: '2 / 4' }}>
          <div className="tv-center-name">{birthInfo.name?.trim() || 'Lá số tử vi'}</div>
          <dl className="tv-center-facts">
            <div><dt>Dương lịch</dt><dd>{solarDate}</dd></div>
            <div><dt>Âm lịch</dt><dd>{lunarDate}<span className="tv-center-more"> năm</span> {CAN_VI[lunarInfo.yearStem]} {CHI_VI[lunarInfo.yearBranch]}</dd></div>
            <div><dt>Giờ sinh</dt><dd>{CHI_VI[birthInfo.hour]}</dd></div>
            <div className="tv-center-wide">
              <dt>Âm dương</dt>
              <dd>{(chart.yinYangGender && YIN_YANG_VI[chart.yinYangGender]) || (birthInfo.gender === 'female' ? 'Nữ' : 'Nam')}</dd>
            </div>
            <div><dt>Cục</dt><dd>{JU_VI[chart.wuxingJuName] || chart.wuxingJuName}</dd></div>
            <div className="tv-center-wide"><dt>Mệnh tại</dt><dd>{CHI_VI[chart.mingGongBranch]}</dd></div>
            <div className="tv-center-wide"><dt>Thân tại</dt><dd>{CHI_VI[chart.shenGongBranch]}</dd></div>
          </dl>
          {currentDx && (
            <div className="tv-center-dx">
              Đại hạn {currentDx.startAge}–{currentDx.endAge}<span className="tv-center-more"> tuổi, cung {palaceVi(currentDx.palaceName)}</span>
            </div>
          )}
        </div>

        {/* Đường nối tam phương tứ chính của cung đang chọn */}
        <AnimatePresence>
          {sanFangBranches !== null && (
            <motion.div
              key={`sf-${selectedBranch}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="tv-sanfang"
              aria-hidden="true"
            >
              <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
                {(() => {
                  const p0 = BRANCH_SVG_POS[sanFangBranches[0]];
                  const p1 = BRANCH_SVG_POS[sanFangBranches[1]];
                  const p2 = BRANCH_SVG_POS[sanFangBranches[2]];
                  const p3 = BRANCH_SVG_POS[sanFangBranches[3]];
                  const seg = (a: number[], b: number[], k: string) => (
                    <line key={k} x1={`${a[0]}%`} y1={`${a[1]}%`} x2={`${b[0]}%`} y2={`${b[1]}%`} />
                  );
                  return (
                    <>
                      {seg(p0, p1, 'xung')}
                      {seg(p0, p2, 'h1')}
                      {seg(p2, p3, 'h2')}
                      {seg(p3, p0, 'h3')}
                      {[p0, p1, p2, p3].map((p, i) => (
                        <circle key={i} cx={`${p[0]}%`} cy={`${p[1]}%`} r={i === 0 ? 4 : 3} data-main={i === 0 ? '' : undefined} />
                      ))}
                    </>
                  );
                })()}
              </svg>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Chú giải */}
      <ul className="tv-legend" aria-label="Chú giải màu">
        <li data-k="major">Chính tinh</li>
        <li data-k="lucky">Cát tinh</li>
        <li data-k="sha">Sát tinh</li>
        <li data-k="loc">Hóa Lộc</li>
        <li data-k="quyen">Hóa Quyền</li>
        <li data-k="khoa">Hóa Khoa</li>
        <li data-k="ky">Hóa Kỵ</li>
      </ul>

      {/* Cung đang chọn */}
      {selected ? (
        <section className="tv-detail" aria-live="polite">
          <div className="tv-detail-head">
            <div>
              <h2>Cung {palaceVi(selected.name)}</h2>
              <p>{palaceMeaning(selected.name)}</p>
            </div>
            {onAskPalace && (
              <button type="button" className="tv-btn tv-btn-gold" disabled={askBusy} onClick={() => onAskPalace(selected)}>
                {askBusy ? 'AI đang trả lời…' : 'Hỏi AI về cung này'}
              </button>
            )}
          </div>
          <dl className="tv-detail-list">
            <div>
              <dt>Vị trí</dt>
              <dd>
                {CAN_VI[selected.stem]} {CHI_VI[selected.branch]}
                {selected.daXianAge ? `, đại hạn ${selected.daXianAge[0]}–${selected.daXianAge[1]} tuổi` : ''}
              </dd>
            </div>
            {([
              ['Chính tinh', 'major'],
              ['Cát tinh', 'lucky'],
              ['Sát tinh', 'sha'],
              ['Sao khác', 'minor'],
            ] as const).map(([label, type]) => {
              const list = selected.stars.filter(st => st.type === type);
              if (type !== 'major' && list.length === 0) return null;
              return (
                <div key={type}>
                  <dt>{label}</dt>
                  <dd className="tv-detail-stars" data-type={type}>
                    {list.length === 0 && 'Vô chính diệu (mượn sao cung xung chiếu)'}
                    {list.map(st => (
                      <span key={st.name}>
                        <span>{st.name}</span>
                        {st.brightnessRaw && BRIGHT_VI[st.brightnessRaw] ? ` (${BRIGHT_VI[st.brightnessRaw]})` : ''}
                        {st.siHua ? ` hóa ${TU_HOA_VI[st.siHua]}` : ''}
                      </span>
                    ))}
                  </dd>
                </div>
              );
            })}
            <div>
              <dt>Tam phương tứ chính</dt>
              <dd>
                {palaceVi(palaceMap[(selected.branch + 6) % 12]?.name || '')} (xung chiếu),{' '}
                {palaceVi(palaceMap[(selected.branch + 4) % 12]?.name || '')},{' '}
                {palaceVi(palaceMap[(selected.branch + 8) % 12]?.name || '')}
              </dd>
            </div>
          </dl>
        </section>
      ) : (
        <p className="tv-detail-hint">Bấm vào một cung để xem các sao trong cung và tam phương tứ chính.</p>
      )}
    </div>
  );
}
