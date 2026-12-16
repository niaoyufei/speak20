"use client";

import { ArrowRight, Sparkles, Volume2 } from "lucide-react";
import { RewriteItem } from "@/lib/types";

interface DiagnosticCardProps {
  rewrites: RewriteItem[];
  onSpeak?: (text: string) => void;
}

function renderHighlightedSentence(sentence: string, keyPhrase?: string) {
  if (!keyPhrase || !keyPhrase.trim()) return sentence;
  const idx = sentence.toLowerCase().indexOf(keyPhrase.trim().toLowerCase());
  if (idx === -1) return sentence;

  const before = sentence.slice(0, idx);
  const match = sentence.slice(idx, idx + keyPhrase.trim().length);
  const after = sentence.slice(idx + keyPhrase.trim().length);

  return (
    <>
      {before}
      <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-900">
        {match}
      </span>
      {after}
    </>
  );
}

export default function DiagnosticCard({
  rewrites,
  onSpeak,
}: DiagnosticCardProps) {
  if (!rewrites.length) return null;

  return (
    <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 to-white p-3.5 shadow-xs">
      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-emerald-800">
        <Sparkles className="h-4 w-4 text-emerald-600" />
        <span>停顿诊断 · 3 处母语地道升级</span>
      </div>

      <div className="space-y-2.5">
        {rewrites.map((item, idx) => (
          <div
            key={`${item.nativeWay}-${idx}`}
            className="rounded-xl border border-emerald-100 bg-white p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="rounded-lg bg-slate-50 px-2.5 py-1.5">
                  <span className="mr-1.5 inline-block rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    原句
                  </span>
                  <span className="text-xs text-slate-600">
                    {item.userSaid}
                  </span>
                </div>

                <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                  <ArrowRight className="h-3 w-3" />
                  <span>母语地道说法</span>
                </div>
                <p className="text-sm font-semibold leading-relaxed text-slate-900">
                  {renderHighlightedSentence(item.nativeWay, item.keyPhrase)}
                </p>
              </div>

              {onSpeak && (
                <button
                  type="button"
                  onClick={() => onSpeak(item.nativeWay)}
                  aria-label="朗读地道说法"
                  className="shrink-0 rounded-full bg-emerald-50 p-1.5 text-emerald-700 active:scale-95"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <p className="mt-2 rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900">
              💡 {item.tipZh}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
