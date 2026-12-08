'use client';
import { CHI_VI, CHI_RANGE } from '@/lib/vi-names';

/** Vị trí 12 chi trên lá số: [hàng, cột] trong lưới 4×4 */
const POS: [number, number][] = [
  [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4],
];

interface HourBoardProps {
  /** Chi của giờ sinh đang chọn (0 = Tý); null khi chưa chọn giờ */
  branch: number | null;
  unknown: boolean;
  onPick: (branch: number) => void;
  /** Các dòng tóm tắt hiện ở giữa: tên, ngày sinh, nơi sinh */
  lines: string[];
}

/**
 * Khung lá số 12 cung dùng làm bảng chọn giờ sinh: bấm một ô là chọn giờ đó.
 * Ô đang sáng là giờ sinh (đã chỉnh theo giờ mặt trời thực).
 */
export default function HourBoard({ branch, unknown, onPick, lines }: HourBoardProps) {
  return (
    <div className="tv-board" role="group" aria-label="Chọn giờ sinh theo 12 giờ âm lịch">
      {POS.map(([row, col], b) => {
        const active = !unknown && b === branch;
        return (
          <button
            key={b}
            type="button"
            className="tv-board-cell"
            style={{ gridRow: row, gridColumn: col }}
            aria-pressed={active}
            onClick={() => onPick(b)}
          >
            <span className="tv-board-chi">{CHI_VI[b]}</span>
            <span className="tv-board-range">{CHI_RANGE[b]}</span>
          </button>
        );
      })}
      <div className="tv-board-mid" aria-live="polite">
        {unknown ? (
          <>
            <span className="tv-board-k">Chưa rõ giờ sinh</span>
            <span className="tv-board-note">Lá số sẽ lập theo giờ Tý</span>
          </>
        ) : branch === null ? (
          <>
            <span className="tv-board-k">Giờ sinh</span>
            <span className="tv-board-note">Bấm một ô quanh đây,<br />hoặc chọn giờ theo đồng hồ</span>
          </>
        ) : (
          <>
            <span className="tv-board-k">Giờ sinh</span>
            <strong className="tv-board-big">{CHI_VI[branch]}</strong>
            <span className="tv-board-note">{CHI_RANGE[branch]}</span>
          </>
        )}
        {lines.length > 0 && (
          <span className="tv-board-lines">
            {lines.map(l => <span key={l}>{l}</span>)}
          </span>
        )}
      </div>
    </div>
  );
}
