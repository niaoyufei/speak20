"use client";

import { useState } from "react";
import { BookmarkPlus, BookOpen, Check, Volume2, X } from "lucide-react";
import { saveChunksToLibrary } from "@/lib/storage";
import { ProficiencyLevel, Scenario, VocabItem } from "@/lib/types";

interface VocabDrawerProps {
  open: boolean;
  scenario: Scenario;
  defaultLevel: ProficiencyLevel;
  onClose: () => void;
  onSpeak: (text: string) => void;
}

const LEVEL_TABS: Array<{ id: "all" | ProficiencyLevel; label: string }> = [
  { id: "all", label: "全部" },
  { id: "beginner", label: "新手" },
  { id: "intermediate", label: "进阶" },
  { id: "advanced", label: "老手" },
];

const LEVEL_BADGE: Record<
  ProficiencyLevel,
  { label: string; className: string }
> = {
  beginner: { label: "新手", className: "bg-emerald-50 text-emerald-700" },
  intermediate: { label: "进阶", className: "bg-indigo-50 text-indigo-700" },
  advanced: { label: "老手", className: "bg-violet-50 text-violet-700" },
};

export default function VocabDrawer({
  open,
  scenario,
  defaultLevel,
  onClose,
  onSpeak,
}: VocabDrawerProps) {
  const [filter, setFilter] = useState<"all" | ProficiencyLevel>(defaultLevel);
  const [savedTerms, setSavedTerms] = useState<Set<string>>(new Set());

  if (!open) return null;

  const list =
    filter === "all"
      ? scenario.vocab
      : scenario.vocab.filter((v) => v.level === filter);

  function handleSaveVocab(item: VocabItem) {
    saveChunksToLibrary([
      {
        phrase: item.term,
        meaningZh: item.meaningZh,
        example: item.example,
      },
    ]);
    setSavedTerms((prev) => new Set(prev).add(item.term));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px]">
      <div className="flex max-h-[84dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl">
        {/* 标题 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                本场景高频词袋
              </h2>
              <p className="text-[11px] text-slate-500">
                {scenario.titleZh} · 共 {scenario.vocab.length} 组生词与地道表达
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭场景词袋"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 难度筛选 */}
        <div className="flex items-center gap-1.5 border-b border-slate-100 px-5 py-2.5">
          {LEVEL_TABS.map((tab) => {
            const active = filter === tab.id;
            const count =
              tab.id === "all"
                ? scenario.vocab.length
                : scenario.vocab.filter((v) => v.level === tab.id).length;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>

        {/* 词条列表 */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-3.5">
          {list.map((item) => {
            const badge = LEVEL_BADGE[item.level];
            const isSaved = savedTerms.has(item.term);
            return (
              <div
                key={item.term}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-sm font-bold text-indigo-800">
                        {item.term}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-medium text-slate-700">
                      {item.meaningZh}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSpeak(item.example)}
                    aria-label="朗读例句"
                    className="shrink-0 rounded-full bg-white p-1.5 text-slate-500 shadow-2xs ring-1 ring-slate-200 active:scale-95 hover:text-indigo-600"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="mt-2 rounded-xl bg-white px-3 py-2 text-xs leading-relaxed text-slate-600 ring-1 ring-slate-100">
                  “{item.example}”
                </p>

                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSaveVocab(item)}
                    disabled={isSaved}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
                      isSaved
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-white text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-50"
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="h-3 w-3" />
                        已存入表达库
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="h-3 w-3" />
                        存入表达库
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
