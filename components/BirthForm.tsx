'use client';
import { useState, useEffect, type ReactNode } from 'react';
import type { BirthInfo } from '@/lib/ziwei/types';
import { VN_PROVINCES as PROVINCES } from '@/lib/ziwei/cities-vn';
import { formToBirthInfo, formToTrueSolarTime } from '@/lib/ziwei/share';
import { CHI_VI, CHI_RANGE } from '@/lib/vi-names';
import HourBoard from '@/components/HourBoard';

export interface BirthFormState {
  name: string;
  year: string;
  month: string;
  day: string;
  clockHour: string;
  clockMinute: string;
  unknownTime: boolean;
  province: string;
  city: string;
  longitude: number;
  gender: 'male' | 'female';
}

interface BirthFormProps {
  onSubmit: (info: BirthInfo) => void;
  loading?: boolean;
  initialData?: Partial<BirthFormState>;
  onFormSave?: (data: BirthFormState) => void;
  /** Ẩn nút "Lập lá số" (khi trang cha tự gọi) */
  hideSubmit?: boolean;
  /** Phần mở đầu đặt phía trên form (tiêu đề, lời dẫn) */
  intro?: ReactNode;
}

const THIS_YEAR = 2026;

/** Ngày có thật trên lịch không */
function isValidDate(y: number, m: number, d: number): boolean {
  if (!y || !m || !d) return false;
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export default function BirthForm({ onSubmit, loading, initialData, onFormSave, hideSubmit, intro }: BirthFormProps) {
  const [form, setForm] = useState<BirthFormState>({
    name: initialData?.name ?? '',
    year: initialData?.year ?? '',
    month: initialData?.month ?? '',
    day: initialData?.day ?? '',
    clockHour: initialData?.clockHour ?? '',
    clockMinute: initialData?.clockMinute ?? '0',
    unknownTime: initialData?.unknownTime ?? false,
    province: initialData?.province ?? '',
    city: initialData?.city ?? '',
    longitude: initialData?.longitude ?? 105.85,
    gender: initialData?.gender ?? 'male',
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Báo trạng thái form cho trang cha mỗi khi đổi
  useEffect(() => {
    onFormSave?.({ ...form });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);

  const solarTime = formToTrueSolarTime(form);
  // Không đặt sẵn giờ nào: sai giờ là sai cả lá số, nên người xem phải tự chọn (hoặc báo không rõ giờ)
  const hourChosen = form.clockHour !== '';
  const branch = form.unknownTime ? 0 : hourChosen ? solarTime.branch : null;
  const offsetMin = Math.round(solarTime.totalCorrectionMinutes);

  // ─── Kiểm tra dữ liệu ───
  const y = parseInt(form.year) || 0;
  const m = parseInt(form.month) || 0;
  const d = parseInt(form.day) || 0;
  const errors = {
    day: !form.day ? 'Chọn ngày sinh.'
      : form.year && form.month && !isValidDate(y, m, d) ? `Tháng ${m} năm ${y} không có ngày ${d}. Chọn lại ngày.`
      : '',
    month: !form.month ? 'Chọn tháng sinh.' : '',
    year: !form.year ? 'Chọn năm sinh.'
      : y < 1900 || y > THIS_YEAR ? `Năm sinh phải từ 1900 đến ${THIS_YEAR}.`
      : '',
    hour: !form.unknownTime && !hourChosen ? 'Chọn giờ sinh, hoặc đánh dấu "Không rõ giờ sinh".' : '',
  };
  const hasError = Object.values(errors).some(Boolean);
  const showErr = (field: string) => touched[field] || submitAttempted;
  const dateError = (['day', 'month', 'year'] as const).map(f => (showErr(f) ? errors[f] : '')).find(Boolean) || '';
  const hourError = submitAttempted ? errors.hour : '';

  const handleProvince = (prov: string) => {
    const first = PROVINCES.find(p => p.name === prov)?.cities[0];
    setForm({ ...form, province: prov, city: first?.name || '', longitude: first?.longitude ?? 105.85 });
  };

  /** Chọn giờ theo tên chi: lấy giữa khung giờ (Thìn là 08:00) để không lệch sang giờ khác khi chỉnh giờ mặt trời */
  const pickBranch = (b: number) => {
    setForm({ ...form, unknownTime: false, clockHour: String((b * 2) % 24), clockMinute: '0' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitAttempted(true);
    setTouched({ year: true, month: true, day: true });
    if (hasError) return;
    onFormSave?.({ ...form });
    // Đi qua formToBirthInfo: hàm này lo quy tắc giờ Tý muộn (23:00–23:59 tính sang ngày hôm sau)
    onSubmit(formToBirthInfo(form));
  };

  const dateFilled = !!form.day && !!form.month && !!form.year && !errors.day && !errors.month && !errors.year;
  const boardLines = [
    form.name.trim(),
    dateFilled ? `${d}/${m}/${y}` : '',
    form.province,
  ].filter(Boolean);

  return (
    <div className="tv-start">
      <div className="tv-start-main">
        {intro}
        <form className="tv-form" onSubmit={handleSubmit} noValidate>
          <div className="tv-field">
            <label htmlFor="bf-name">Họ tên <span className="tv-opt">(không bắt buộc)</span></label>
            <input
              id="bf-name"
              className="tv-input"
              type="text"
              placeholder="Nhập họ tên"
              autoComplete="name"
              maxLength={60}
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
            />
          </div>

          <fieldset className="tv-field">
            <legend>Ngày sinh <span className="tv-opt">(dương lịch)</span></legend>
            <div className="tv-row-3">
              <select
                className="tv-input"
                aria-label="Ngày sinh"
                aria-invalid={!!(showErr('day') && errors.day)}
                aria-describedby={dateError ? 'bf-date-err' : undefined}
                value={form.day}
                onChange={e => { setForm({ ...form, day: e.target.value }); setTouched(t => ({ ...t, day: true })); }}
              >
                <option value="">Ngày</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map(dy => (
                  <option key={dy} value={String(dy)}>{dy}</option>
                ))}
              </select>
              <select
                className="tv-input"
                aria-label="Tháng sinh"
                aria-invalid={!!(showErr('month') && errors.month)}
                aria-describedby={dateError ? 'bf-date-err' : undefined}
                value={form.month}
                onChange={e => { setForm({ ...form, month: e.target.value }); setTouched(t => ({ ...t, month: true })); }}
              >
                <option value="">Tháng</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map(mo => (
                  <option key={mo} value={String(mo)}>Tháng {mo}</option>
                ))}
              </select>
              <select
                className="tv-input"
                aria-label="Năm sinh"
                aria-invalid={!!(showErr('year') && errors.year)}
                aria-describedby={dateError ? 'bf-date-err' : undefined}
                value={form.year}
                onChange={e => { setForm({ ...form, year: e.target.value }); setTouched(t => ({ ...t, year: true })); }}
              >
                <option value="">Năm</option>
                {Array.from({ length: THIS_YEAR - 1899 }, (_, i) => THIS_YEAR - i).map(yr => (
                  <option key={yr} value={String(yr)}>{yr}</option>
                ))}
              </select>
            </div>
            {dateError && <p id="bf-date-err" className="tv-error" role="alert">{dateError}</p>}
          </fieldset>

          <div className="tv-field">
            <label htmlFor="bf-place">Nơi sinh <span className="tv-opt">(không bắt buộc)</span></label>
            <select id="bf-place" className="tv-input" value={form.province} onChange={e => handleProvince(e.target.value)}>
              <option value="">Chọn tỉnh, thành phố</option>
              {PROVINCES.map(p => (
                <option key={p.name} value={p.name}>{p.name}</option>
              ))}
            </select>
            <p className="tv-hint">
              {form.province
                ? `Kinh độ ${form.longitude.toFixed(1)}° Đông: giờ mặt trời thực lệch ${offsetMin > 0 ? '+' : ''}${offsetMin} phút so với giờ đồng hồ.`
                : 'Có nơi sinh thì giờ sinh được chỉnh sang giờ mặt trời thực, lá số chính xác hơn.'}
            </p>
          </div>

          <fieldset className="tv-field">
            <legend>Giờ sinh <span className="tv-opt">(giờ Việt Nam)</span></legend>
            <div className="tv-row-2" data-off={form.unknownTime ? '' : undefined}>
              <select
                className="tv-input"
                aria-label="Giờ"
                aria-invalid={!!hourError}
                aria-describedby={hourError ? 'bf-hour-err' : undefined}
                disabled={form.unknownTime}
                value={form.clockHour}
                onChange={e => setForm({ ...form, clockHour: e.target.value })}
              >
                <option value="">Giờ</option>
                {Array.from({ length: 24 }, (_, i) => i).map(h => (
                  <option key={h} value={String(h)}>{h.toString().padStart(2, '0')} giờ</option>
                ))}
              </select>
              <select
                className="tv-input"
                aria-label="Phút"
                disabled={form.unknownTime}
                value={form.clockMinute}
                onChange={e => setForm({ ...form, clockMinute: e.target.value })}
              >
                {Array.from({ length: 60 }, (_, i) => i).map(min => (
                  <option key={min} value={String(min)}>{min.toString().padStart(2, '0')} phút</option>
                ))}
              </select>
            </div>

            {/* Màn hẹp: chọn nhanh theo tên giờ (màn rộng dùng khung lá số bên cạnh) */}
            <div className="tv-chips" role="group" aria-label="Chọn nhanh theo tên giờ">
              {CHI_VI.map((name, b) => (
                <button
                  key={name}
                  type="button"
                  className="tv-chip"
                  aria-pressed={b === branch && !form.unknownTime}
                  onClick={() => pickBranch(b)}
                >
                  {name}
                </button>
              ))}
            </div>

            <p className="tv-hint tv-hour-result" aria-live="polite">
              {form.unknownTime
                ? 'Lá số sẽ lập theo giờ Tý.'
                : branch === null
                  ? 'Chọn theo đồng hồ, hoặc bấm tên giờ nếu bạn chỉ nhớ sinh giờ nào (Tý, Sửu, Dần…).'
                  : <>Giờ sinh tính ra: <strong>giờ {CHI_VI[branch]}</strong> ({CHI_RANGE[branch]}).</>}
            </p>
            {hourError && <p id="bf-hour-err" className="tv-error" role="alert">{hourError}</p>}

            <label className="tv-check">
              <input
                type="checkbox"
                checked={form.unknownTime}
                onChange={e => setForm({ ...form, unknownTime: e.target.checked })}
              />
              <span>Không rõ giờ sinh</span>
            </label>
          </fieldset>

          <fieldset className="tv-field">
            <legend>Giới tính</legend>
            <div className="tv-seg" role="radiogroup" aria-label="Giới tính">
              {(['male', 'female'] as const).map(g => (
                <button
                  key={g}
                  type="button"
                  role="radio"
                  aria-checked={form.gender === g}
                  className="tv-seg-btn"
                  tabIndex={form.gender === g ? 0 : -1}
                  onClick={() => setForm({ ...form, gender: g })}
                  onKeyDown={e => {
                    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
                    e.preventDefault();
                    const other = g === 'male' ? 'female' : 'male';
                    setForm({ ...form, gender: other });
                    const sib = e.currentTarget.parentElement?.querySelector<HTMLElement>(`[data-g="${other}"]`);
                    sib?.focus();
                  }}
                  data-g={g}
                >
                  {g === 'male' ? 'Nam' : 'Nữ'}
                </button>
              ))}
            </div>
          </fieldset>

          {!hideSubmit && (
            <button type="submit" className="tv-submit" disabled={loading}>
              {loading ? 'Đang lập lá số…' : 'Lập lá số'}
            </button>
          )}
        </form>
      </div>

      <aside className="tv-start-side">
        <HourBoard branch={branch} unknown={form.unknownTime} onPick={pickBranch} lines={boardLines} />
        <p className="tv-board-caption">Bấm vào một ô để chọn giờ sinh theo tên giờ.</p>
      </aside>
    </div>
  );
}
