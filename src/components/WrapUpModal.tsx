"use client";

import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  BookmarkPlus,
  Check,
  Download,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { saveChunksToLibrary } from "@/lib/storage";
import { WrapUpResult } from "@/lib/types";

interface WrapUpModalProps {
  open: boolean;
  result: WrapUpResult | null;
  elapsedSeconds: number;
  scenarioTitleZh: string;
  onClose: () => void;
  onFinishHome: () => void;
}

function renderHighlighted(sentence: string, keyPhrase?: string) {
  if (!keyPhrase || !keyPhrase.trim()) return sentence;
  const idx = sentence.toLowerCase().indexOf(keyPhrase.trim().toLowerCase());
  if (idx === -1) return sentence;
  const before = sentence.slice(0, idx);
  const match = sentence.slice(idx, idx + keyPhrase.trim().length);
  const after = sentence.slice(idx + keyPhrase.trim().length);
  return (
    <>
      {before}
      <span className="rounded bg-emerald-100 px-1 py-0.5 text-emerald-900">
        {match}
      </span>
      {after}
    </>
  );
}

export default function WrapUpModal({
  open,
  result,
  elapsedSeconds,
  scenarioTitleZh,
  onClose,
  onFinishHome,
}: WrapUpModalProps) {
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  if (!open || !result) return null;

  const minutesText = Math.max(1, Math.round(elapsedSeconds / 60));
  const todayStr = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  function handleSaveLibrary() {
    if (!result) return;
    saveChunksToLibrary(result.chunks);
    setSavedToLibrary(true);
  }

  async function handleExportPng() {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    setExportMsg(null);
    try {
      const dataUrl = await toPng(cardRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const link = document.createElement("a");
      link.download = `Speak20-打卡-${todayStr.replace(/\//g, "-")}.png`;
      link.href = dataUrl;
      link.click();
      setExportMsg("打卡图已导出保存！");
    } catch {
      setExportMsg("导出图片失败，请截图保存或稍后重试。");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/55 backdrop-blur-[2px] sm:items-center">
      <div className="flex max-h-[90dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* 顶部标题 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                今日口袋错题卡
              </h2>
              <p className="text-[11px] text-slate-500">
                明日 3 个新话题已自动保存至首页
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭复盘弹窗"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 滚动内容 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* 可导出的极简打卡图区域 */}
          <div
            ref={cardRef}
            className="rounded-2xl border border-slate-200 bg-gradient-to-br from-indigo-50/70 via-white to-emerald-50/60 p-4"
          >
            <div className="flex items-center justify-between border-b border-slate-200/70 pb-3">
              <div>
                <p className="text-xs font-bold tracking-wide text-indigo-600">
                  SPEAK20 · DAILY CHECK-IN
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">
                  {scenarioTitleZh}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-semibold text-slate-700">
                  {todayStr}
                </p>
                <p className="text-[11px] text-emerald-700">
                  开口练习 {minutesText} 分钟
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                今日 3 句地道升级
              </p>
              {result.rewrites.map((item, idx) => (
                <div
                  key={`${item.nativeWay}-${idx}`}
                  className="rounded-xl bg-white/95 p-3 ring-1 ring-slate-200/70"
                >
                  <p className="text-[11px] text-slate-500">
                    <span className="mr-1 rounded bg-slate-100 px-1 py-0.5 text-[10px] font-semibold text-slate-500">
                      原句
                    </span>
                    {item.userSaid}
                  </p>
                  <p className="mt-1.5 text-xs font-bold leading-relaxed text-slate-900">
                    {renderHighlighted(item.nativeWay, item.keyPhrase)}
                  </p>
                  <p className="mt-1 text-[11px] text-indigo-700">
                    💡 {item.tipZh}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 高频地道词块 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-800">
                今日可复用词块（{result.chunks.length}）
              </h3>
              <button
                type="button"
                onClick={handleSaveLibrary}
                disabled={savedToLibrary}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition active:scale-95 ${
                  savedToLibrary
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {savedToLibrary ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    已存入表达库
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    一键存入《专属表达库》
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2">
              {result.chunks.map((chunk, idx) => (
                <div
                  key={`${chunk.phrase}-${idx}`}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                >
                  <p className="text-xs font-bold text-indigo-700">
                    {chunk.phrase}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {chunk.meaningZh}
                  </p>
                  <p className="mt-1 text-[11px] italic text-slate-500">
                    “{chunk.example}”
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 明日新话题预览 */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-800">
              已为明天准备好 3 个话题开头
            </h3>
            <div className="space-y-1.5">
              {result.tomorrowStarters.map((starter, idx) => (
                <div
                  key={`${starter.topicTitleZh}-${idx}`}
                  className="rounded-xl border border-amber-100 bg-amber-50/60 px-3 py-2"
                >
                  <p className="text-xs font-semibold text-amber-900">
                    {idx + 1}. {starter.topicTitleZh}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-800/80">
                    {starter.openingQuestionEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {exportMsg && (
            <p className="text-center text-xs font-medium text-emerald-700">
              {exportMsg}
            </p>
          )}
        </div>

        {/* 底部操作按钮 */}
        <div className="flex items-center gap-2.5 border-t border-slate-100 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl border border-indigo-200 bg-indigo-50 py-3 text-xs font-bold text-indigo-700 transition active:scale-95 disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            保存打卡图 (PNG)
          </button>

          <button
            type="button"
            onClick={onFinishHome}
            className="flex flex-1 items-center justify-center rounded-2xl bg-slate-900 py-3 text-xs font-bold text-white transition active:scale-95"
          >
            完成并返回首页
          </button>
        </div>
      </div>
    </div>
  );
}
