"use client";

import { useState } from "react";
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  Loader2,
  PenLine,
  Sparkles,
  Volume2,
} from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { saveChunksToLibrary } from "@/lib/storage";
import {
  AgeTrack,
  ChatResponsePayload,
  IntentRewriteResult,
  ProficiencyLevel,
  RewriteItem,
} from "@/lib/types";

interface DiagnosticCardProps {
  rewrites: RewriteItem[];
  scenarioId?: string;
  track?: AgeTrack;
  level?: ProficiencyLevel;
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
  scenarioId,
  track = "adult",
  level = "intermediate",
  onSpeak,
}: DiagnosticCardProps) {
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [intentInput, setIntentInput] = useState("");
  const [loadingIdx, setLoadingIdx] = useState<number | null>(null);
  const [customResults, setCustomResults] = useState<
    Record<number, IntentRewriteResult>
  >({});
  const [savedKeys, setSavedKeys] = useState<Set<string>>(new Set());

  if (!rewrites.length) return null;

  async function handleRewriteByIntent(idx: number, originalUserSaid: string) {
    const clean = intentInput.trim();
    if (!clean || loadingIdx !== null) return;
    setLoadingIdx(idx);
    try {
      const res = await fetchWithTimeout("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [],
          phase: "DIAGNOSE",
          scenarioId,
          track,
          level,
          mode: "rewrite_intent",
          chineseIntent: clean,
          originalUserSaid,
        }),
      });
      const data = (await res.json()) as ChatResponsePayload;
      if (res.ok && data.intentRewrite) {
        setCustomResults((prev) => ({
          ...prev,
          [idx]: data.intentRewrite!,
        }));
        setEditingIdx(null);
        setIntentInput("");
      }
    } catch {
      // ignore transient error
    } finally {
      setLoadingIdx(null);
    }
  }

  function handleSaveCustom(res: IntentRewriteResult) {
    saveChunksToLibrary([
      {
        phrase: res.keyPhrase || res.casualEn,
        meaningZh: res.tipZh,
        example: res.casualEn,
      },
    ]);
    setSavedKeys((prev) => new Set(prev).add(res.casualEn));
  }

  return (
    <div className="rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/90 to-white p-3.5 shadow-xs">
      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-emerald-800">
        <Sparkles className="h-4 w-4 text-emerald-600" />
        <span>停顿诊断 · 母语地道升级（可写中文原意深度改写）</span>
      </div>

      <div className="space-y-2.5">
        {rewrites.map((item, idx) => {
          const custom = customResults[idx];
          const isEditing = editingIdx === idx;
          return (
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

                  {item.intendedZh && (
                    <p className="text-[11px] text-slate-400">
                      AI 理解你想表达：{item.intendedZh}
                    </p>
                  )}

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

              {/* 深度校正中文原意入口 */}
              <div className="mt-2 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      setEditingIdx(null);
                    } else {
                      setEditingIdx(idx);
                      setIntentInput(item.intendedZh || "");
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <PenLine className="h-3 w-3" />
                  {isEditing ? "取消校正" : "写中文原意，重新生成地道说法"}
                </button>
              </div>

              {isEditing && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={intentInput}
                    onChange={(e) => setIntentInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        void handleRewriteByIntent(idx, item.userSaid);
                      }
                    }}
                    placeholder="输入你真正想表达的中文意思..."
                    className="min-w-0 flex-1 rounded-xl border border-indigo-200 bg-indigo-50/30 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-500 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRewriteByIntent(idx, item.userSaid)}
                    disabled={!intentInput.trim() || loadingIdx === idx}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    {loadingIdx === idx ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "生成"
                    )}
                  </button>
                </div>
              )}

              {/* 根据用户准确中文原意生成的新版本 */}
              {custom && (
                <div className="mt-2.5 space-y-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-indigo-800">
                      ✨ 按你的中文原意定制
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSaveCustom(custom)}
                      disabled={savedKeys.has(custom.casualEn)}
                      className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200"
                    >
                      {savedKeys.has(custom.casualEn) ? (
                        <>
                          <Check className="h-2.5 w-2.5 text-emerald-600" />
                          已存
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-2.5 w-2.5" />
                          存表达库
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5">
                    <p className="text-xs text-slate-800">
                      <span className="mr-1 font-bold text-indigo-600">口语：</span>
                      {custom.casualEn}
                    </p>
                    {onSpeak && (
                      <button
                        type="button"
                        onClick={() => onSpeak(custom.casualEn)}
                        className="shrink-0 text-indigo-600"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5">
                    <p className="text-xs text-slate-800">
                      <span className="mr-1 font-bold text-emerald-600">礼貌：</span>
                      {custom.politeEn}
                    </p>
                    {onSpeak && (
                      <button
                        type="button"
                        onClick={() => onSpeak(custom.politeEn)}
                        className="shrink-0 text-emerald-600"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-[11px] text-indigo-900/80">
                    💡 {custom.tipZh}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
