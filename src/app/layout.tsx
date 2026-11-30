import type { Metadata } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'WarehouseCRM+ · Floor Map & Inventory Platform (v1.0)',
  description:
    'Scale-accurate warehouse digital twin, strict FIFO inventory governance, executive analytics, and live Firestore logistics platform.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-theme="light"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-[#F3F4F6] text-[#1A171A] dark:bg-[#1A171A] dark:text-[#F9FAFB] font-sans transition-colors">
        {children}
      </body>
    </html>
  );
}
