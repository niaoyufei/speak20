"use client";

import { BookMarked, CheckCircle2, Trash2, Volume2, X } from "lucide-react";
import { LibraryChunk } from "@/lib/types";

interface LibraryDrawerProps {
  open: boolean;
  chunks: LibraryChunk[];
  onClose: () => void;
  onMaster: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function LibraryDrawer({
  open,
  chunks,
  onClose,
  onMaster,
  onDelete,
}: LibraryDrawerProps) {
  if (!open) return null;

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
      <div className="flex max-h-[84dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <BookMarked className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">专属表达库</h2>
              <p className="text-[11px] text-slate-500">
                已收藏 {chunks.length} 个地道词块 · 存在本机浏览器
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

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          {chunks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                表达库还是空的
              </p>
              <p className="mt-1 text-xs text-slate-500">
                完成一次 20 分钟练习并在复盘弹窗点击“存入表达库”，地道词块就会自动沉淀到这里。
              </p>
            </div>
          ) : (
            chunks.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-indigo-700">
                      {item.phrase}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-slate-700">
                      {item.meaningZh}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(item.example || item.phrase)}
                    aria-label="朗读例句"
                    className="rounded-full bg-white p-1.5 text-slate-500 shadow-xs ring-1 ring-slate-200 hover:text-indigo-600"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-100">
                  “{item.example}”
                </p>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span>
                    {new Date(item.createdAt).toLocaleDateString("zh-CN")}
                  </span>
                  <div className="flex items-center gap-2">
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
                      aria-label="删除词块"
                      className="rounded-full p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
