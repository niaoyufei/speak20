"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Dices, Sparkles } from "lucide-react";
import { getRandomScenario, getScenariosByTrack } from "@/lib/scenarios";
import { getTrackConfig } from "@/lib/tracks";
import { AgeTrack, Scenario } from "@/lib/types";

interface ScenarioPickerProps {
  track: AgeTrack;
  selectedId: string;
  onSelect: (scenario: Scenario) => void;
}

export default function ScenarioPicker({
  track,
  selectedId,
  onSelect,
}: ScenarioPickerProps) {
  const scenarios = useMemo(() => getScenariosByTrack(track), [track]);
  const trackCfg = getTrackConfig(track);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(scenarios.map((s) => s.category)));
    return ["全部", ...unique];
  }, [scenarios]);

  const [category, setCategory] = useState<string>("全部");
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setCategory("全部");
    setExpanded(false);
  }, [track]);

  const filtered =
    category === "全部"
      ? scenarios
      : scenarios.filter((s) => s.category === category);

  const visibleList = expanded ? filtered : filtered.slice(0, 6);

  function handleRandomDraw() {
    const picked = getRandomScenario(selectedId, track);
    onSelect(picked);
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {trackCfg.label} · 专属场景池（{scenarios.length} 选 1）
          </h2>
          <p className="text-xs text-slate-500">
            热身结束后自动切入，支持抽签或自选
          </p>
        </div>
        <button
          type="button"
          onClick={handleRandomDraw}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition active:scale-95 hover:bg-indigo-100"
        >
          <Dices className="h-3.5 w-3.5" />
          随机抽签
        </button>
      </div>

      {/* 分类筛选胶囊 */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {categories.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200/80 hover:bg-slate-50"
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* 场景卡片 */}
      <div className="grid grid-cols-1 gap-2">
        {visibleList.map((scenario) => {
          const isSelected = scenario.id === selectedId;
          return (
            <button
              key={scenario.id}
              type="button"
              onClick={() => onSelect(scenario)}
              className={`flex w-full items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                isSelected
                  ? "border-indigo-500 bg-indigo-50/60 shadow-xs"
                  : "border-slate-200/80 bg-white hover:border-slate-300"
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[11px] font-bold text-slate-600">
                    {scenario.number}
                  </span>
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {scenario.titleZh}
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                    {scenario.category}
                  </span>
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

      {filtered.length > 6 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-white/70 py-2 text-xs font-medium text-slate-600 hover:bg-white"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
          {expanded
            ? "收起部分场景"
            : `展开全部 ${filtered.length} 个场景`}
        </button>
      )}
    </section>
  );
}
