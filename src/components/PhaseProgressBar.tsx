"use client";

import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  FastForward,
  Flag,
  Languages,
  SlidersHorizontal,
} from "lucide-react";
import { SessionPhase, TrackConfig, VoiceOptionId } from "@/lib/types";

interface PhaseProgressBarProps {
  elapsedSeconds: number;
  phase: SessionPhase;
  trackConfig: TrackConfig;
  scenarioTitleZh: string;
  diagnoseTurns: number;
  showAllTranslations: boolean;
  voice: VoiceOptionId;
  speechRate: number;
  onBack: () => void;
  onFastForward: () => void;
  onJumpDiagnose: () => void;
  onWrapUpNow: () => void;
  onOpenVocab: () => void;
  onToggleTranslations: () => void;
  onChangeVoice: (voice: VoiceOptionId) => void;
  onChangeRate: (rate: number) => void;
}

const VOICE_OPTIONS: Array<{ id: VoiceOptionId; label: string }> = [
  { id: "en-US-JennyNeural", label: "美式女声" },
  { id: "en-US-GuyNeural", label: "美式男声" },
  { id: "en-GB-SoniaNeural", label: "英式女声" },
];

function formatClock(seconds: number, totalSeconds: number): string {
  const clamped = Math.max(0, Math.min(totalSeconds, seconds));
  const mm = String(Math.floor(clamped / 60)).padStart(2, "0");
  const ss = String(clamped % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export default function PhaseProgressBar({
  elapsedSeconds,
  phase,
  trackConfig,
  scenarioTitleZh,
  diagnoseTurns,
  showAllTranslations,
  voice,
  speechRate,
  onBack,
  onFastForward,
  onJumpDiagnose,
  onWrapUpNow,
  onOpenVocab,
  onToggleTranslations,
  onChangeVoice,
  onChangeRate,
}: PhaseProgressBarProps) {
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

  const totalSeconds = trackConfig.totalMinutes * 60;
  const warmupEnd = trackConfig.warmupMinutes * 60;
  const roleplayEnd =
    (trackConfig.warmupMinutes + trackConfig.roleplayMinutes) * 60;

  const warmupPct = Math.min(100, (elapsedSeconds / warmupEnd) * 100);
  const roleplayPct =
    elapsedSeconds <= warmupEnd
      ? 0
      : Math.min(
          100,
          ((elapsedSeconds - warmupEnd) / (roleplayEnd - warmupEnd)) * 100
        );
  const diagnosePct =
    elapsedSeconds <= roleplayEnd
      ? 0
      : Math.min(
          100,
          ((elapsedSeconds - roleplayEnd) / (totalSeconds - roleplayEnd)) * 100
        );

  const phaseLabel =
    phase === "WARMUP"
      ? `${trackConfig.label} · 破冰热身`
      : phase === "ROLEPLAY"
      ? `阶段二 · ${scenarioTitleZh}`
      : phase === "DIAGNOSE"
      ? `阶段三 · ${trackConfig.phase3Label} (${diagnoseTurns}/2 轮后抽查)`
      : phase === "SPOT_CHECK"
      ? "阶段三 · 突击抽查 Spot-Check"
      : "阶段四 · 结束复盘";

  const phaseBadgeClass =
    phase === "WARMUP"
      ? "bg-amber-100 text-amber-800"
      : phase === "ROLEPLAY"
      ? "bg-indigo-100 text-indigo-800"
      : phase === "SPOT_CHECK"
      ? "bg-rose-100 text-rose-700"
      : "bg-emerald-100 text-emerald-800";

  const currentVoiceLabel =
    VOICE_OPTIONS.find((v) => v.id === voice)?.label || "美式女声";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-3.5 pb-2.5 pt-3 backdrop-blur-md">
      {/* 顶部栏：返回 + 计时器 + 快捷按钮 */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回首页"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-700 active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div className="inline-flex items-center gap-1.5">
            <span className="font-mono text-sm font-bold text-slate-900">
              {formatClock(elapsedSeconds, totalSeconds)}
            </span>
            <span className="text-[11px] text-slate-400">
              / {String(trackConfig.totalMinutes).padStart(2, "0")}:00
            </span>
          </div>
          <div className="mt-0.5 flex justify-center">
            <span
              className={`max-w-[200px] truncate rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${phaseBadgeClass}`}
            >
              {phaseLabel}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {isMock && phase !== "WRAP_UP" && (
            <button
              type="button"
              onClick={onFastForward}
              title="开发调试：快进到下一阶段"
              className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200 active:scale-95"
            >
              <FastForward className="h-3 w-3" />
              快进
            </button>
          )}
          <button
            type="button"
            onClick={
              phase === "WARMUP" || phase === "ROLEPLAY"
                ? onJumpDiagnose
                : onWrapUpNow
            }
            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white active:scale-95"
          >
            <Flag className="h-3 w-3" />
            {phase === "WARMUP" || phase === "ROLEPLAY"
              ? "提前诊断"
              : "立即复盘"}
          </button>
        </div>
      </div>

      {/* 动态三段式进度条 */}
      <div
        className="mt-2.5 grid gap-1.5"
        style={{
          gridTemplateColumns: `${trackConfig.warmupMinutes}fr ${trackConfig.roleplayMinutes}fr ${trackConfig.diagnoseMinutes}fr`,
        }}
      >
        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-300"
              style={{ width: `${warmupPct}%` }}
            />
          </div>
          <p
            className={`mt-1 text-[10px] font-medium ${
              phase === "WARMUP" ? "text-amber-700" : "text-slate-400"
            }`}
          >
            {trackConfig.warmupMinutes}m 热身
          </p>
        </div>

        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all duration-300"
              style={{ width: `${roleplayPct}%` }}
            />
          </div>
          <p
            className={`mt-1 text-center text-[10px] font-medium ${
              phase === "ROLEPLAY" ? "text-indigo-700" : "text-slate-400"
            }`}
          >
            {trackConfig.roleplayMinutes}m 场景互动
          </p>
        </div>

        <div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                phase === "SPOT_CHECK" ? "bg-rose-500" : "bg-emerald-500"
              }`}
              style={{ width: `${diagnosePct}%` }}
            />
          </div>
          <p
            className={`mt-1 text-right text-[10px] font-medium ${
              phase === "DIAGNOSE" || phase === "SPOT_CHECK"
                ? "text-emerald-700"
                : "text-slate-400"
            }`}
          >
            {trackConfig.diagnoseMinutes}m {trackConfig.phase3Label}
          </p>
        </div>
      </div>

      {/* 轻量学习工具栏：场景词袋 / 双语翻译开关 / 音色语速 */}
      <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
        <button
          type="button"
          onClick={onOpenVocab}
          className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 active:scale-95"
        >
          <BookOpen className="h-3 w-3" />
          场景词袋
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTranslations}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
              showAllTranslations
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            <Languages className="h-3 w-3" />
            {showAllTranslations ? "已显译文" : "译文隐藏"}
          </button>

          <button
            type="button"
            onClick={() => setAudioMenuOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
              audioMenuOpen
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            {currentVoiceLabel} · {speechRate}x
          </button>
        </div>
      </div>

      {/* 音色 & 语速快捷面板 */}
      {audioMenuOpen && (
        <div className="mt-2 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/90 p-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              真人音色
            </span>
            <div className="flex gap-1">
              {VOICE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeVoice(opt.id)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    voice === opt.id
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-500">
              朗读语速
            </span>
            <div className="flex gap-1">
              {[
                { val: 0.85, label: "0.85x 慢速" },
                { val: 1.0, label: "1.0x 常速" },
              ].map((spd) => (
                <button
                  key={spd.val}
                  type="button"
                  onClick={() => onChangeRate(spd.val)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    speechRate === spd.val
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 ring-1 ring-slate-200"
                  }`}
                >
                  {spd.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
