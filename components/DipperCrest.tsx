/**
 * Chòm Bắc Đẩu: bảy sao mang đúng tên bảy chính tinh trong Tử Vi (Tham Lang … Phá Quân),
 * hai sao đầu gầu chỉ về sao Tử Vi (sao Bắc Cực). Chỉ để minh họa.
 */
const STARS: { x: number; y: number; name: string; lx: number; ly: number }[] = [
  { x: 16, y: 86, name: 'Phá Quân', lx: 2, ly: 107 },
  { x: 64, y: 64, name: 'Vũ Khúc', lx: 42, ly: 51 },
  { x: 106, y: 70, name: 'Liêm Trinh', lx: 82, ly: 92 },
  { x: 150, y: 80, name: 'Văn Khúc', lx: 132, ly: 66 },
  { x: 156, y: 122, name: 'Lộc Tồn', lx: 116, ly: 141 },
  { x: 206, y: 128, name: 'Cự Môn', lx: 190, ly: 147 },
  { x: 232, y: 86, name: 'Tham Lang', lx: 243, ly: 91 },
];
const PATH = 'M16 86 L64 64 L106 70 L150 80 L156 122 L206 128 L232 86 L150 80';

export default function DipperCrest({ className = '' }: { className?: string }) {
  return (
    <svg className={`tv-crest ${className}`} viewBox="0 0 340 152" role="img" aria-label="Chòm Bắc Đẩu chỉ về sao Tử Vi">
      <path className="tv-crest-line" d={PATH} pathLength={1} />
      <path className="tv-crest-pointer" d="M232 86 L272 21" pathLength={1} />
      {STARS.map(s => (
        <g key={s.name}>
          <circle className="tv-crest-star" cx={s.x} cy={s.y} r="2.6" />
          <text className="tv-crest-label" x={s.lx} y={s.ly}>{s.name}</text>
        </g>
      ))}
      <g className="tv-crest-pole">
        <circle cx="274" cy="18" r="9" className="tv-crest-halo" />
        <path d="M274 7 L276.6 15.4 L285 18 L276.6 20.6 L274 29 L271.4 20.6 L263 18 L271.4 15.4 Z" className="tv-crest-polestar" />
        <text x="291" y="23" className="tv-crest-polelabel">Tử Vi</text>
      </g>
    </svg>
  );
}
