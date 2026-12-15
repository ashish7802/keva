import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kova — AI Assistant',
  description:
    'Fast, voice-enabled JARVIS-style AI assistant powered by Gemini with multimodal file/photo analysis, live web & news, and local PC automation.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="antialiased bg-[#F5F6F8] text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
