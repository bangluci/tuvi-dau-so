'use client';
import { useEffect, useRef, useState } from 'react';

/**
 * Ô tick "chọn tất cả" ở đầu bảng và nút tải hỏi đáp. Đọc các ô tick name="id" trong cùng form.
 */
export function SelectAll({ formId }: { formId: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    const sync = () => {
      const boxes = [...form.querySelectorAll<HTMLInputElement>('input[name="id"]')];
      const n = boxes.filter(b => b.checked).length;
      if (ref.current) {
        ref.current.checked = n > 0 && n === boxes.length;
        ref.current.indeterminate = n > 0 && n < boxes.length;
      }
      form.dispatchEvent(new CustomEvent('tv-count', { detail: n }));
    };
    form.addEventListener('change', sync);
    sync();
    return () => form.removeEventListener('change', sync);
  }, [formId]);
  return (
    <input
      ref={ref}
      type="checkbox"
      className="adm-tick"
      aria-label="Chọn tất cả lá số trên trang này"
      onChange={e => {
        const form = document.getElementById(formId) as HTMLFormElement | null;
        form?.querySelectorAll<HTMLInputElement>('input[name="id"]').forEach(b => { b.checked = e.target.checked; });
        form?.dispatchEvent(new Event('change'));
      }}
    />
  );
}

export function DownloadSelected({ formId }: { formId: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const form = document.getElementById(formId);
    const on = (e: Event) => setN((e as CustomEvent<number>).detail);
    form?.addEventListener('tv-count', on);
    return () => form?.removeEventListener('tv-count', on);
  }, [formId]);
  return (
    <button type="submit" form={formId} className="adm-btn" disabled={n === 0}>
      {n === 0 ? 'Tick lá số để tải hỏi đáp' : `Tải hỏi đáp ${n} lá số đã chọn`}
    </button>
  );
}
