"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ExternalLink, X } from "lucide-react";

export default function WeChatBanner() {
  const [isWeChat, setIsWeChat] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const ua = navigator.userAgent || "";
      if (/MicroMessenger/i.test(ua)) {
        setIsWeChat(true);
      }
    }
  }, []);

  if (!isWeChat || dismissed) return null;

  return (
    <div className="sticky top-0 z-50 flex items-start gap-2.5 bg-amber-500 px-3.5 py-2.5 text-white shadow-sm">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1 text-xs leading-relaxed">
        <p className="font-semibold">检测到微信内置浏览器</p>
        <p className="opacity-95">
          为避免麦克风和语音播放被拦截，请点击右上角「···」→「在默认浏览器（Safari / Chrome）打开」
          <ExternalLink className="ml-1 inline h-3 w-3" />
        </p>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="关闭微信提示"
        className="rounded-full p-1 hover:bg-white/20"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
