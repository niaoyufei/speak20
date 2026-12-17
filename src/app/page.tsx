"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  ChevronRight,
  Clock,
  GraduationCap,
  LogOut,
  Play,
  Sparkles,
} from "lucide-react";
import AuthGate from "@/components/AuthGate";
import LibraryDrawer from "@/components/LibraryDrawer";
import ScenarioPicker from "@/components/ScenarioPicker";
import VocabDrawer from "@/components/VocabDrawer";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { getScenariosByTrack } from "@/lib/scenarios";
import {
  clearAuthState,
  getAuthState,
  getLastWrapUp,
  getLibraryChunks,
  getSavedTrack,
  incrementChunkMastered,
  removeLibraryChunk,
  saveTrack,
} from "@/lib/storage";
import { getTrackConfig, TRACK_LIST } from "@/lib/tracks";
import {
  AgeTrack,
  LibraryChunk,
  ProficiencyLevel,
  Scenario,
  TomorrowStarter,
  WrapUpResult,
} from "@/lib/types";

const LEVEL_OPTIONS: Array<{
  id: ProficiencyLevel;
  label: string;
  desc: string;
}> = [
  { id: "beginner", label: "新手", desc: "简单高频句" },
  { id: "intermediate", label: "进阶", desc: "日常地道搭配" },
  { id: "advanced", label: "老手", desc: "母语习语与语气" },
];

export default function HomePage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [verified, setVerified] = useState(false);
  const [track, setTrack] = useState<AgeTrack>("adult");
  const [selectedScenario, setSelectedScenario] = useState<Scenario>(
    () => getScenariosByTrack("adult")[0]
  );
  const [level, setLevel] = useState<ProficiencyLevel>("intermediate");
  const [lastWrapUp, setLastWrapUp] = useState<WrapUpResult | null>(null);
  const [library, setLibrary] = useState<LibraryChunk[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);

  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
  const trackConfig = getTrackConfig(track);

  useEffect(() => {
    const auth = getAuthState();
    setVerified(Boolean(auth?.verified));
    const savedTrack = getSavedTrack();
    setTrack(savedTrack);
    setSelectedScenario(getScenariosByTrack(savedTrack)[0]);
    if (savedTrack === "preschool") {
      setLevel("beginner");
    }
    setLastWrapUp(getLastWrapUp());
    setLibrary(getLibraryChunks());
    setHydrated(true);
  }, []);

  function handleSelectTrack(nextTrack: AgeTrack) {
    setTrack(nextTrack);
    saveTrack(nextTrack);
    setSelectedScenario(getScenariosByTrack(nextTrack)[0]);
    if (nextTrack === "preschool") {
      setLevel("beginner");
    }
  }

  const speakPreview = useCallback(
    async (text: string) => {
      if (!text.trim() || typeof window === "undefined") return;
      const fallback = () => {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "en-US";
        utter.rate = trackConfig.defaultRate;
        window.speechSynthesis.speak(utter);
      };
      try {
        const res = await fetchWithTimeout(
          "/api/tts",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text,
              voice: "en-US-JennyNeural",
              rate: trackConfig.defaultRate,
            }),
          },
          18000
        );
        if (
          res.ok &&
          (res.headers.get("content-type") || "").includes("audio/mpeg")
        ) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          return;
        }
        fallback();
      } catch {
        fallback();
      }
    },
    [trackConfig.defaultRate]
  );

  function startPractice(starter?: TomorrowStarter) {
    const params = new URLSearchParams();
    params.set("track", track);
    params.set("scenario", selectedScenario.id);
    params.set("level", level);
    if (starter) {
      params.set("starterTopic", starter.topicTitleZh);
      params.set("starterQuestion", starter.openingQuestionEn);
    }
    router.push(`/practice?${params.toString()}`);
  }

  function handleLogoutAuth() {
    clearAuthState();
    setVerified(false);
  }

  if (!hydrated) {
    return (
      <main className="flex flex-1 items-center justify-center p-6">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </main>
    );
  }

  if (!verified) {
    return <AuthGate onVerified={() => setVerified(true)} />;
  }

  const starters = lastWrapUp?.tomorrowStarters ?? [];

  return (
    <main className="flex flex-1 flex-col px-4 pb-8 pt-4">
      {/* 顶部栏 */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                Speak20
              </h1>
              {isMock && (
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  演示模式
                </span>
              )}
            </div>
            <p className="whitespace-nowrap text-[11px] text-slate-500">
              全龄 AI 英语口语私教
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setLibrary(getLibraryChunks());
              setLibraryOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs active:scale-95"
          >
            <BookMarked className="h-3.5 w-3.5 text-indigo-600" />
            <span>表达库</span>
            <span className="rounded-full bg-indigo-50 px-1.5 text-[10px] font-bold text-indigo-700">
              {library.length}
            </span>
          </button>

          <button
            type="button"
            onClick={handleLogoutAuth}
            title="退出暗号验证"
            aria-label="退出暗号验证"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 hover:text-slate-600 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* 学段模式切换（4 大学段） */}
      <section className="mt-4">
        <div className="mb-2 flex items-center gap-1.5">
          <GraduationCap className="h-4 w-4 text-indigo-600" />
          <h2 className="text-xs font-bold text-slate-700">
            选择学习阶段（自动切换专属场景与节奏）
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {TRACK_LIST.map((item) => {
            const active = track === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTrack(item.id)}
                className={`rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${
                  active
                    ? "border-indigo-500 bg-indigo-50/70 shadow-xs"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-xs font-bold ${
                      active ? "text-indigo-800" : "text-slate-900"
                    }`}
                  >
                    {item.label}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      active ? item.badgeClass : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item.ageRange}
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">
                  {item.totalMinutes} 分钟 ·{" "}
                  {getScenariosByTrack(item.id).length} 个专属场景
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 核心主卡片：难度选择 + 开始今日练习 */}
      <section
        className={`mt-3.5 rounded-3xl bg-gradient-to-br ${trackConfig.accentColor} p-5 text-white shadow-md`}
      >
        <div className="flex items-center justify-between text-xs text-white/90">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-medium">
            <Clock className="h-3.5 w-3.5" />
            {trackConfig.warmupMinutes}m 热身 · {trackConfig.roleplayMinutes}m
            场景 · {trackConfig.diagnoseMinutes}m {trackConfig.phase3Label}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-bold leading-snug">
          {track === "preschool"
            ? "宝贝，今天一起玩 10 分钟英语吧！"
            : track === "primary"
            ? "每天 15 分钟，轻松开口说完整英文！"
            : track === "junior"
            ? "中考口语高频实战，每天练出高分感！"
            : "今天想先开口聊 20 分钟吗？"}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-white/90">
          当前已选场景：
          <strong className="text-white">
            {selectedScenario.number}. {selectedScenario.titleZh}
          </strong>
        </p>

        {/* 难度程度选择：新手 / 进阶 / 老手 */}
        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-black/15 p-1">
          {LEVEL_OPTIONS.map((opt) => {
            const active = level === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevel(opt.id)}
                className={`rounded-xl px-2 py-1.5 text-center transition ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                <p className="text-xs font-bold">{opt.label}</p>
                <p
                  className={`mt-0.5 text-[10px] ${
                    active ? "text-slate-500" : "text-white/75"
                  }`}
                >
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex gap-2">
          <button
            type="button"
            onClick={() => startPractice()}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-slate-900 shadow-sm transition active:scale-[0.99] hover:bg-slate-50"
          >
            <Play className="h-4 w-4 fill-current" />
            开始今日练习
          </button>

          <button
            type="button"
            onClick={() => setVocabOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white/15 px-3.5 py-3.5 text-xs font-semibold text-white ring-1 ring-white/25 transition active:scale-95 hover:bg-white/25"
          >
            <BookOpen className="h-4 w-4" />
            场景词袋
          </button>
        </div>
      </section>

      {/* 跨天记忆闭环：昨日遗留 3 个话题卡片 */}
      <section className="mt-5 space-y-2.5">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            昨日遗留 · 今日新话题卡片
          </h2>
          <p className="text-xs text-slate-500">
            点任意卡片开聊，AI 会静默把昨日 3 个词块融入对话抽查
          </p>
        </div>

        {starters.length > 0 ? (
          <div className="space-y-2">
            {starters.slice(0, 3).map((starter, idx) => (
              <button
                key={`${starter.topicTitleZh}-${idx}`}
                type="button"
                onClick={() => startPractice(starter)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/80 to-white p-3.5 text-left shadow-2xs transition active:scale-[0.99] hover:border-amber-300"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400/20 text-[11px] font-bold text-amber-800">
                      {idx + 1}
                    </span>
                    <p className="truncate text-sm font-bold text-slate-900">
                      {starter.topicTitleZh}
                    </p>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    “{starter.openingQuestionEn}”
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-amber-600" />
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/80 p-4 text-center">
            <p className="text-xs font-medium text-slate-600">
              完成今天第一次复盘后，这里会自动生成明天专属的 3 个新话题卡片 ✨
            </p>
          </div>
        )}
      </section>

      {/* 分龄专属高频实战场景池 */}
      <div className="mt-6">
        <ScenarioPicker
          track={track}
          selectedId={selectedScenario.id}
          onSelect={(scenario) => setSelectedScenario(scenario)}
        />
      </div>

      {/* 《专属表达库》抽屉 */}
      <LibraryDrawer
        open={libraryOpen}
        chunks={library}
        onClose={() => setLibraryOpen(false)}
        onMaster={(id) => setLibrary(incrementChunkMastered(id))}
        onDelete={(id) => setLibrary(removeLibraryChunk(id))}
      />

      {/* 本场景高频词袋抽屉 */}
      <VocabDrawer
        open={vocabOpen}
        scenario={selectedScenario}
        defaultLevel={level}
        onClose={() => {
          setVocabOpen(false);
          setLibrary(getLibraryChunks());
        }}
        onSpeak={(text) => void speakPreview(text)}
      />
    </main>
  );
}
