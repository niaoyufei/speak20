"use client";

import { useState } from "react";
import { BookMarked, CheckCircle2, Trash2, Volume2, X } from "lucide-react";
import { LibraryChunk, ReviewFrequency } from "@/lib/types";

interface LibraryDrawerProps {
  open: boolean;
  chunks: LibraryChunk[];
  onClose: () => void;
  onMaster: (id: string) => void;
  onChangeFrequency: (id: string, frequency: ReviewFrequency) => void;
  onDelete: (id: string) => void;
}

const FREQ_OPTIONS: Array<{
  id: ReviewFrequency;
  label: string;
  activeClass: string;
}> = [
  { id: "high", label: "🔥 高频", activeClass: "bg-rose-100 text-rose-700" },
  { id: "medium", label: "🔁 中频", activeClass: "bg-indigo-100 text-indigo-700" },
  { id: "low", label: "🌱 低频", activeClass: "bg-amber-100 text-amber-800" },
  { id: "paused", label: "✅ 已掌握", activeClass: "bg-emerald-100 text-emerald-700" },
];

export default function LibraryDrawer({
  open,
  chunks,
  onClose,
  onMaster,
  onChangeFrequency,
  onDelete,
}: LibraryDrawerProps) {
  const [tab, setTab] = useState<"all" | "chunk" | "sentence">("all");

  if (!open) return null;

  const filtered = chunks.filter((item) => {
    const kind = item.kind ?? "chunk";
    if (tab === "all") return true;
    return kind === tab;
  });

  const chunkCount = chunks.filter((c) => (c.kind ?? "chunk") === "chunk").length;
  const sentenceCount = chunks.filter((c) => c.kind === "sentence").length;

  function speakText(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "en-US";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px]">
      <div className="flex max-h-[86dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                专属表达 / 句库
              </h2>
              <p className="text-[11px] text-slate-500">
                共 {chunks.length} 条 · 可自定义 AI 反复抽查频率
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭表达库"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 顶部分类 Tab：全部 / 词块 / 整句 */}
        <div className="flex items-center gap-1.5 border-b border-slate-100 px-5 py-2.5">
          {[
            { id: "all" as const, label: `全部 (${chunks.length})` },
            { id: "chunk" as const, label: `词块 (${chunkCount})` },
            { id: "sentence" as const, label: `整句 (${sentenceCount})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                这里还没有收藏内容
              </p>
              <p className="mt-1 text-xs text-slate-500">
                聊天中点任意气泡的「收藏句子」，或在场景词袋/复盘卡里点击收藏，都会自动沉淀到这里并按频率反复抽查。
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const currentFreq: ReviewFrequency =
                item.reviewFrequency ?? "medium";
              const isSentence = item.kind === "sentence";
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isSentence
                              ? "bg-violet-100 text-violet-700"
                              : "bg-indigo-100 text-indigo-700"
                          }`}
                        >
                          {isSentence ? "整句" : "词块"}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleDateString("zh-CN")}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold leading-snug text-slate-900">
                        {item.phrase}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-slate-600">
                        {item.meaningZh}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(item.phrase)}
                      aria-label="朗读"
                      className="rounded-full bg-white p-1.5 text-slate-500 shadow-xs ring-1 ring-slate-200 hover:text-indigo-600"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {!isSentence && item.example && (
                    <p className="mt-2 rounded-xl bg-white px-3 py-1.5 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-100">
                      “{item.example}”
                    </p>
                  )}

                  {/* 自定义考察频率选择器 */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1">
                    {FREQ_OPTIONS.map((opt) => {
                      const active = currentFreq === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeFrequency(item.id, opt.id)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
                            active
                              ? opt.activeClass
                              : "bg-white text-slate-400 ring-1 ring-slate-200 hover:text-slate-600"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/60 pt-2 text-[11px] text-slate-400">
                    <button
                      type="button"
                      onClick={() => onMaster(item.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 active:scale-95"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      练熟 +1（已 {item.masteredCount} 次）
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.id)}
                      aria-label="删除"
                      className="rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
