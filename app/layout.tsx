import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: 'Tử Vi Đẩu Số · Lập lá số và luận giải',
  description: 'Lập lá số Tử Vi Đẩu Số theo hệ phái Nghê Hải Hạ: nhập ngày giờ sinh, xem lá số 12 cung và phần luận giải của AI bằng tiếng Việt.',
};

export const viewport: Viewport = {
  themeColor: '#0b0920',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Hai phông dùng ngay ở màn đầu */}
        <link rel="preload" href="/fonts/nsd-vi.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/bvp-400-vi.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        {children}
        {/* Dịch tên sao, tên thần sát từ bộ máy lập lá số sang tiếng Việt khi hiển thị */}
        <Script src="/vi.js" strategy="beforeInteractive" />
        <Analytics />
      </body>
    </html>
  );
}
