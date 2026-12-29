"use client";

import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import {
  BookmarkPlus,
  Check,
  CheckCircle2,
  Circle,
  Download,
  Flame,
  Loader2,
  PenLine,
  Sparkles,
  Star,
  Volume2,
  X,
} from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { saveChunksToLibrary } from "@/lib/storage";
import {
  AgeTrack,
  ChatResponsePayload,
  IntentRewriteResult,
  ProficiencyLevel,
  WrapUpResult,
} from "@/lib/types";

interface WrapUpModalProps {
  open: boolean;
  result: WrapUpResult | null;
  elapsedSeconds: number;
  streakDays: number;
  track: AgeTrack;
  level: ProficiencyLevel;
  scenarioId: string;
  scenarioTitleZh: string;
  onSpeak?: (text: string) => void;
  onClose: () => void;
  onFinishHome: () => void;
}

const CONFETTI_PIECES = [
  { left: "8%", bg: "bg-amber-400", delay: "0ms" },
  { left: "18%", bg: "bg-indigo-500", delay: "120ms" },
  { left: "29%", bg: "bg-emerald-400", delay: "60ms" },
  { left: "41%", bg: "bg-rose-400", delay: "180ms" },
  { left: "53%", bg: "bg-violet-500", delay: "90ms" },
  { left: "65%", bg: "bg-amber-300", delay: "210ms" },
  { left: "77%", bg: "bg-emerald-500", delay: "40ms" },
  { left: "89%", bg: "bg-pink-400", delay: "150ms" },
];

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
  streakDays,
  track,
  level,
  scenarioId,
  scenarioTitleZh,
  onSpeak,
  onClose,
  onFinishHome,
}: WrapUpModalProps) {
  const [savedToLibrary, setSavedToLibrary] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportMsg, setExportMsg] = useState<string | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);

  // 每条改写的中文原意深度校正
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [intentInput, setIntentInput] = useState("");
  const [intentLoading, setIntentLoading] = useState(false);
  const [customByIdx, setCustomByIdx] = useState<
    Record<number, IntentRewriteResult>
  >({});

  // 额外补一句刚才憋着没说出口的中文
  const [extraChinese, setExtraChinese] = useState("");
  const [extraLoading, setExtraLoading] = useState(false);
  const [extraResult, setExtraResult] = useState<IntentRewriteResult | null>(
    null
  );
  const [savedCustomSet, setSavedCustomSet] = useState<Set<string>>(new Set());

  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open && result) {
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 2100);
      return () => clearTimeout(t);
    }
  }, [open, result]);

  if (!open || !result) return null;

  const minutesText = Math.max(1, Math.round(elapsedSeconds / 60));
  const todayStr = new Date().toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const goals = result.goals ?? [];
  const completedCount = goals.filter((g) => g.completed).length;
  const computedRate =
    typeof result.completionRate === "number"
      ? Math.max(0, Math.min(100, Math.round(result.completionRate)))
      : goals.length > 0
      ? Math.round((completedCount / goals.length) * 100)
      : 100;

  const isKidsTrack = track === "preschool" || track === "primary";

  function handleSaveLibrary() {
    if (!result) return;
    saveChunksToLibrary(result.chunks);
    setSavedToLibrary(true);
  }

  function handleSaveCustomItem(res: IntentRewriteResult) {
    saveChunksToLibrary([
      {
        phrase: res.keyPhrase || res.casualEn,
        meaningZh: res.tipZh,
        example: res.casualEn,
      },
    ]);
    setSavedCustomSet((prev) => new Set(prev).add(res.casualEn));
  }

  async function requestIntentRewrite(
    chineseText: string,
    originalUserSaid?: string
  ): Promise<IntentRewriteResult | null> {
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
        chineseIntent: chineseText,
        originalUserSaid,
      }),
    });
    const data = (await res.json()) as ChatResponsePayload;
    if (res.ok && data.intentRewrite) {
      return data.intentRewrite;
    }
    return null;
  }

  async function handleRewriteItem(idx: number, originalUserSaid: string) {
    const clean = intentInput.trim();
    if (!clean || intentLoading) return;
    setIntentLoading(true);
    try {
      const out = await requestIntentRewrite(clean, originalUserSaid);
      if (out) {
        setCustomByIdx((prev) => ({ ...prev, [idx]: out }));
        setEditingIdx(null);
        setIntentInput("");
      }
    } finally {
      setIntentLoading(false);
    }
  }

  async function handleExtraChinese() {
    const clean = extraChinese.trim();
    if (!clean || extraLoading) return;
    setExtraLoading(true);
    try {
      const out = await requestIntentRewrite(clean);
      if (out) {
        setExtraResult(out);
      }
    } finally {
      setExtraLoading(false);
    }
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
      <div className="relative flex max-h-[92dvh] w-full max-w-[430px] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* 通关五彩礼花动效 */}
        {showConfetti && (
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 h-44 overflow-hidden"
            aria-hidden="true"
          >
            {CONFETTI_PIECES.map((piece, i) => (
              <span
                key={i}
                className={`animate-confetti absolute top-2 h-2.5 w-2.5 rounded-sm ${piece.bg}`}
                style={{ left: piece.left, animationDelay: piece.delay }}
              />
            ))}
          </div>
        )}

        {/* 顶部标题 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                🎉 今日通关 · 口袋错题卡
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
          {/* 战绩庆祝横幅 */}
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-emerald-600 p-3.5 text-white shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Flame className="h-4 w-4 text-amber-300" />
                <span>连续打卡第 {Math.max(1, streakDays)} 天</span>
              </div>
              {isKidsTrack && (
                <div className="flex items-center gap-0.5 text-amber-300">
                  <Star className="h-4 w-4 fill-current animate-bounce" />
                  <Star className="h-4 w-4 fill-current animate-bounce [animation-delay:120ms]" />
                  <Star className="h-4 w-4 fill-current animate-bounce [animation-delay:240ms]" />
                </div>
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-white/15 px-2 py-2">
                <p className="text-[10px] text-white/80">实际开口耗时</p>
                <p className="mt-0.5 text-base font-extrabold">
                  {minutesText} 分钟
                </p>
              </div>
              <div className="rounded-xl bg-white/15 px-2 py-2">
                <p className="text-[10px] text-white/80">场景任务完成度</p>
                <p className="mt-0.5 text-base font-extrabold">
                  {computedRate}%
                </p>
              </div>
            </div>
          </div>

          {/* 动态拆解的场景小目标清单 */}
          {goals.length > 0 && (
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800">
                  本场景目标拆解（已完成 {completedCount}/{goals.length}）
                </h3>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  {computedRate}%
                </span>
              </div>
              <div className="space-y-1.5">
                {goals.map((g, i) => (
                  <div
                    key={`${g.titleZh}-${i}`}
                    className="flex items-center gap-2 text-xs"
                  >
                    {g.completed ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                    )}
                    <span
                      className={
                        g.completed
                          ? "font-medium text-slate-800"
                          : "text-slate-400"
                      }
                    >
                      {g.titleZh}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                  开口 {minutesText} 分钟 · 完成度 {computedRate}%
                </p>
              </div>
            </div>

            <div className="mt-3 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                今日真实表达 · 地道升级
              </p>
              {result.rewrites.map((item, idx) => {
                const custom = customByIdx[idx];
                const isEditing = editingIdx === idx;
                return (
                  <div
                    key={`${item.nativeWay}-${idx}`}
                    className="rounded-xl bg-white/95 p-3 ring-1 ring-slate-200/70"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-slate-500">
                          <span className="mr-1 rounded bg-slate-100 px-1 py-0.5 text-[10px] font-semibold text-slate-500">
                            原句
                          </span>
                          {item.userSaid}
                        </p>
                        {item.intendedZh && (
                          <p className="mt-1 text-[10px] text-slate-400">
                            AI 理解原意：{item.intendedZh}
                          </p>
                        )}
                        <p className="mt-1.5 text-xs font-bold leading-relaxed text-slate-900">
                          {renderHighlighted(item.nativeWay, item.keyPhrase)}
                        </p>
                      </div>
                      {onSpeak && (
                        <button
                          type="button"
                          onClick={() => onSpeak(item.nativeWay)}
                          className="shrink-0 rounded-full bg-emerald-50 p-1 text-emerald-700"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-indigo-700">
                      💡 {item.tipZh}
                    </p>

                    {/* 校正中文原意 */}
                    <div className="mt-1.5 flex justify-end">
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
                        className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600"
                      >
                        <PenLine className="h-2.5 w-2.5" />
                        {isEditing ? "取消" : "改写中文原意"}
                      </button>
                    </div>

                    {isEditing && (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <input
                          type="text"
                          value={intentInput}
                          onChange={(e) => setIntentInput(e.target.value)}
                          placeholder="输入你想表达的准确中文..."
                          className="min-w-0 flex-1 rounded-lg border border-indigo-200 px-2 py-1 text-xs outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleRewriteItem(idx, item.userSaid)
                          }
                          disabled={!intentInput.trim() || intentLoading}
                          className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                        >
                          {intentLoading ? "..." : "生成"}
                        </button>
                      </div>
                    )}

                    {custom && (
                      <div className="mt-2 space-y-1 rounded-lg bg-indigo-50/70 p-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-indigo-800">
                            ✨ 按你的中文原意生成
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSaveCustomItem(custom)}
                            disabled={savedCustomSet.has(custom.casualEn)}
                            className="text-[10px] font-semibold text-indigo-700 underline"
                          >
                            {savedCustomSet.has(custom.casualEn)
                              ? "已存表达库"
                              : "+存表达库"}
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-800">
                          <strong>口语：</strong>
                          {custom.casualEn}
                        </p>
                        <p className="text-[11px] text-slate-800">
                          <strong>礼貌：</strong>
                          {custom.politeEn}
                        </p>
                        <p className="text-[10px] text-indigo-700">
                          💡 {custom.tipZh}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 补一句刚才憋着没说出口的中文 */}
          <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/40 p-3.5">
            <p className="text-xs font-bold text-indigo-900">
              💬 刚才有哪句中文憋着没说出口？
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              写下来，AI 立刻帮你翻译成最地道的母语说法带走
            </p>
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={extraChinese}
                onChange={(e) => setExtraChinese(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void handleExtraChinese();
                }}
                placeholder="例如：这件显胖，有没有更宽松一点的？"
                className="min-w-0 flex-1 rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => void handleExtraChinese()}
                disabled={!extraChinese.trim() || extraLoading}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {extraLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  "地道转换"
                )}
              </button>
            </div>

            {extraResult && (
              <div className="mt-2.5 space-y-1.5 rounded-xl bg-white p-3 ring-1 ring-indigo-100">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-800">
                    <span className="font-bold text-indigo-600">口语：</span>
                    {extraResult.casualEn}
                  </p>
                  {onSpeak && (
                    <button
                      type="button"
                      onClick={() => onSpeak(extraResult.casualEn)}
                      className="shrink-0 text-indigo-600"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-800">
                    <span className="font-bold text-emerald-600">礼貌：</span>
                    {extraResult.politeEn}
                  </p>
                  {onSpeak && (
                    <button
                      type="button"
                      onClick={() => onSpeak(extraResult.politeEn)}
                      className="shrink-0 text-emerald-600"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-slate-500">
                    💡 {extraResult.tipZh}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSaveCustomItem(extraResult)}
                    disabled={savedCustomSet.has(extraResult.casualEn)}
                    className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700"
                  >
                    {savedCustomSet.has(extraResult.casualEn)
                      ? "✓ 已存"
                      : "+ 存表达库"}
                  </button>
                </div>
              </div>
            )}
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
