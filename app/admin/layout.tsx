import type { ReactNode } from 'react';
import './admin.css';

export const metadata = { title: 'Quản trị · Tử Vi Đẩu Số', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="adm">{children}</div>;
}
