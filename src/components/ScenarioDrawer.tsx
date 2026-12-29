"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, CheckCircle2, Dices, Layers, X } from "lucide-react";
import { getRandomScenario, getScenariosByTrack } from "@/lib/scenarios";
import { getTrackConfig } from "@/lib/tracks";
import { AgeTrack, Scenario } from "@/lib/types";

interface ScenarioDrawerProps {
  open: boolean;
  track: AgeTrack;
  selectedId: string;
  completedIds: string[];
  onClose: () => void;
  onSelect: (scenario: Scenario) => void;
}

export default function ScenarioDrawer({
  open,
  track,
  selectedId,
  completedIds,
  onClose,
  onSelect,
}: ScenarioDrawerProps) {
  const scenarios = useMemo(() => getScenariosByTrack(track), [track]);
  const trackCfg = getTrackConfig(track);
  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(scenarios.map((s) => s.category)));
    return ["全部", ...unique];
  }, [scenarios]);

  const [category, setCategory] = useState("全部");

  useEffect(() => {
    setCategory("全部");
  }, [track, open]);

  if (!open) return null;

  const filtered =
    category === "全部"
      ? scenarios
      : scenarios.filter((s) => s.category === category);

  function handleRandom() {
    const picked = getRandomScenario(selectedId, track);
    onSelect(picked);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 backdrop-blur-[2px]">
      <div className="flex max-h-[85dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-xl">
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Layers className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {trackCfg.label} · 场景模块
              </h2>
              <p className="text-[11px] text-slate-500">
                已完成 {completedIds.length} / {scenarios.length} 课 · 可按顺序或自由挑选
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRandom}
              className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 active:scale-95"
            >
              <Dices className="h-3.5 w-3.5" />
              抽签
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭场景列表"
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 模块分类胶囊 */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-slate-100 px-5 py-2.5">
          {categories.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* 场景列表 */}
        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-3.5">
          {filtered.map((scenario) => {
            const isSelected = scenario.id === selectedId;
            const isDone = completedSet.has(scenario.id);
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => {
                  onSelect(scenario);
                  onClose();
                }}
                className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                  isSelected
                    ? "border-indigo-500 bg-indigo-50/60 shadow-xs"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                      {scenario.number}
                    </span>
                    <span className="truncate text-sm font-semibold text-slate-900">
                      {scenario.titleZh}
                    </span>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                      {scenario.category}
                    </span>
                    {isDone && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        已练
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-xs font-medium text-indigo-600/90">
                    {scenario.titleEn}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {scenario.descriptionZh}
                  </p>
                </div>

                <div
                  className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    isSelected
                      ? "bg-indigo-600 text-white"
                      : "border border-slate-300 bg-white"
                  }`}
                >
                  {isSelected && <Check className="h-3 w-3" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
