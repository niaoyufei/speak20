import type { Metadata, Viewport } from "next";
import "./globals.css";
import WeChatBanner from "@/components/WeChatBanner";

export const metadata: Metadata = {
  title: "Speak20 · 每天 20 分钟 AI 英语口语私教",
  description: "手机优先的 20 分钟 AI 英语口语陪练网页版：防抢话、真实场景实战、停顿诊断与跨天记忆闭环。",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-dvh bg-[#f6f7fb] text-slate-900 antialiased overflow-x-hidden">
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#f6f7fb] shadow-[0_0_40px_rgba(15,23,42,0.06)] sm:border-x sm:border-slate-200/70">
          <WeChatBanner />
          {children}
        </div>
      </body>
    </html>
  );
}
