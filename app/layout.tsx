import type { Metadata } from 'next';
import { DM_Sans, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-jakarta',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

const dmSans = DM_Sans({
  variable: '--font-dm-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'Kova — AI Command & Educator Workspace',
  description:
    'Hybrid AI Command Center and Teacher Studio powered by Gemini Search Grounding, interactive classroom builders, and Live Execution Terminal.',
  openGraph: {
    title: 'Kova — AI Command & Educator Workspace',
    description:
      'Hybrid AI Command Center and Teacher Studio powered by Gemini Search Grounding, interactive classroom builders, and Live Execution Terminal.',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable} antialiased bg-[#F5F6F8] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100`}
      >
        {children}
      </body>
    </html>
  );
}
