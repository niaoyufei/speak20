"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  Layers,
  LogOut,
  Play,
  Shield,
  Sparkles,
  Wand2,
} from "lucide-react";
import AuthGate from "@/components/AuthGate";
import CustomSceneDrawer from "@/components/CustomSceneDrawer";
import LibraryDrawer from "@/components/LibraryDrawer";
import ScenarioDrawer from "@/components/ScenarioDrawer";
import VocabDrawer from "@/components/VocabDrawer";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { getScenariosByTrack } from "@/lib/scenarios";
import {
  clearAuthState,
  getAuthState,
  getCompletedScenarioIds,
  getLastWrapUp,
  getLibraryChunks,
  getSavedTrack,
  getTextbookInput,
  hasChosenTrack,
  incrementChunkMastered,
  removeLibraryChunk,
  saveTextbookInput,
  saveTrack,
  updateChunkFrequency,
} from "@/lib/storage";
import { getTrackConfig, TRACK_LIST } from "@/lib/tracks";
import {
  AccountUser,
  AgeTrack,
  CustomSceneRecord,
  LibraryChunk,
  ProficiencyLevel,
  Scenario,
  TomorrowStarter,
  WrapUpResult,
} from "@/lib/types";

const LEVEL_OPTIONS: Array<{ id: ProficiencyLevel; label: string }> = [
  { id: "beginner", label: "新手" },
  { id: "intermediate", label: "进阶" },
  { id: "advanced", label: "老手" },
];

function getNextSequentialScenario(
  track: AgeTrack,
  completedIds: string[]
): Scenario {
  const list = getScenariosByTrack(track);
  const doneSet = new Set(completedIds);
  const firstUnfinished = list.find((s) => !doneSet.has(s.id));
  return firstUnfinished ?? list[0];
}

export default function HomePage() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [accountsEnabled, setAccountsEnabled] = useState(false);
  const [accountUser, setAccountUser] = useState<AccountUser | null>(null);
  const [verified, setVerified] = useState(false);

  // 分步引导：首次进入先选阶段；选完后进入极简今日主线页，顶部随时可切回重选
  const [choosingTrack, setChoosingTrack] = useState(false);
  const [track, setTrack] = useState<AgeTrack>("adult");
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [selectedScenario, setSelectedScenario] = useState<Scenario>(
    () => getScenariosByTrack("adult")[0]
  );
  const [level, setLevel] = useState<ProficiencyLevel>("intermediate");
  const [lastWrapUp, setLastWrapUp] = useState<WrapUpResult | null>(null);
  const [library, setLibrary] = useState<LibraryChunk[]>([]);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [vocabOpen, setVocabOpen] = useState(false);
  const [scenarioDrawerOpen, setScenarioDrawerOpen] = useState(false);
  const [customSceneOpen, setCustomSceneOpen] = useState(false);
  const [textbookOpen, setTextbookOpen] = useState(false);
  const [textbookText, setTextbookText] = useState("");

  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
  const trackConfig = getTrackConfig(track);
  const trackScenarios = getScenariosByTrack(track);

  useEffect(() => {
    let active = true;
    const chosen = hasChosenTrack();
    const savedTrack = getSavedTrack();
    const done = getCompletedScenarioIds(savedTrack);

    setChoosingTrack(!chosen);
    setTrack(savedTrack);
    setCompletedIds(done);
    setSelectedScenario(getNextSequentialScenario(savedTrack, done));
    if (savedTrack === "preschool") {
      setLevel("beginner");
    }

    setLastWrapUp(getLastWrapUp());
    setLibrary(getLibraryChunks());
    setTextbookText(getTextbookInput());

    fetchWithTimeout("/api/auth/me", { method: "GET" }, 8000)
      .then((res) => res.json())
      .then((data: { accountsEnabled?: boolean; user?: AccountUser | null }) => {
        if (!active) return;
        const enabled = Boolean(data.accountsEnabled);
        setAccountsEnabled(enabled);
        if (enabled) {
          setAccountUser(data.user ?? null);
          setVerified(Boolean(data.user));
        } else {
          const auth = getAuthState();
          setVerified(Boolean(auth?.verified));
        }
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        const auth = getAuthState();
        setVerified(Boolean(auth?.verified));
        setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  function handlePickTrack(nextTrack: AgeTrack) {
    saveTrack(nextTrack);
    const done = getCompletedScenarioIds(nextTrack);
    setTrack(nextTrack);
    setCompletedIds(done);
    setSelectedScenario(getNextSequentialScenario(nextTrack, done));
    if (nextTrack === "preschool") {
      setLevel("beginner");
    } else if (level === "beginner" && nextTrack === "adult") {
      setLevel("intermediate");
    }
    setChoosingTrack(false);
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

  function startCustomScene(scene: CustomSceneRecord) {
    const params = new URLSearchParams();
    params.set("track", scene.track);
    params.set("level", scene.level);
    params.set("customSceneId", scene.id);
    setCustomSceneOpen(false);
    router.push(`/practice?${params.toString()}`);
  }

  async function handleLogoutAuth() {
    clearAuthState();
    if (accountsEnabled) {
      await fetch("/api/auth/me", { method: "DELETE" }).catch(() => {});
      setAccountUser(null);
    }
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
    return (
      <AuthGate
        accountsEnabled={accountsEnabled}
        onVerified={(user) => {
          if (user) setAccountUser(user);
          setVerified(true);
        }}
      />
    );
  }

  // Step 1：极简分步引导——先选学习阶段
  if (choosingTrack) {
    return (
      <main className="flex flex-1 flex-col justify-between px-5 pb-8 pt-8">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">Speak20</h1>
              <p className="text-xs text-slate-500">AI 英语口语私教</p>
            </div>
          </div>

          <h2 className="mt-7 text-2xl font-extrabold tracking-tight text-slate-900">
            先选择你的学习阶段
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            系统会自动匹配专属场景、时长与语速，之后随时可切换。
          </p>

          <div className="mt-6 space-y-3">
            {TRACK_LIST.map((item) => {
              const count = getScenariosByTrack(item.id).length;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handlePickTrack(item.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs transition active:scale-[0.99] hover:border-indigo-400 hover:bg-indigo-50/30"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-slate-900">
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.badgeClass}`}
                      >
                        {item.ageRange}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{item.tagline}</p>
                    <p className="mt-1 text-[11px] font-medium text-indigo-600">
                      {item.totalMinutes} 分钟 / 课 · 共 {count} 个场景
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
                </button>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  // Step 2：极简今日主线页（一屏聚焦，不再铺满所有场景）
  const starters = lastWrapUp?.tomorrowStarters ?? [];

  return (
    <main className="flex flex-1 flex-col px-4 pb-8 pt-4">
      {/* 精简顶部栏：学段切换胶囊 + 表达库 */}
      <header className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setChoosingTrack(true)}
          className="inline-flex min-w-0 items-center gap-2 rounded-full border border-slate-200/90 bg-white py-1.5 pl-2 pr-3 shadow-2xs transition active:scale-95"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-bold text-slate-900">
            {trackConfig.label}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          {isMock && (
            <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
              演示
            </span>
          )}
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          {accountUser?.role === "admin" && (
            <button
              type="button"
              onClick={() => router.push("/admin")}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs active:scale-95"
            >
              <Shield className="h-3.5 w-3.5 text-amber-300" />
              后台
            </button>
          )}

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
            onClick={() => void handleLogoutAuth()}
            title="退出登录"
            aria-label="退出登录"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400 hover:text-slate-600 active:scale-95"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* 登录账户与今日额度轻提示条 */}
      {accountUser && (
        <div className="mt-2.5 flex items-center justify-between px-1 text-[11px] text-slate-500">
          <span>
            当前账号：<strong className="text-slate-800">{accountUser.username}</strong>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-semibold ${
              accountUser.role !== "admin" &&
              accountUser.today_turns >= accountUser.daily_limit
                ? "bg-rose-100 text-rose-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            今日对话：{accountUser.today_turns} /{" "}
            {accountUser.role === "admin" ? "∞" : accountUser.daily_limit} 轮
          </span>
        </div>
      )}

      {/* 今日主线唯一核心卡片（默认按顺序推进，支持随时换场景或预习词袋） */}
      <section
        className={`mt-5 rounded-3xl bg-gradient-to-br ${trackConfig.accentColor} p-5 text-white shadow-md`}
      >
        <div className="flex items-center justify-between gap-2 text-xs text-white/90">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 font-semibold">
            第 {selectedScenario.number} / {trackScenarios.length} 课 ·{" "}
            {selectedScenario.category}
          </span>
          <span className="inline-flex items-center gap-1 font-medium text-white/85">
            <Clock className="h-3.5 w-3.5" />
            {trackConfig.totalMinutes} 分钟
          </span>
        </div>

        <h2 className="mt-4 text-2xl font-extrabold leading-snug">
          {selectedScenario.titleZh}
        </h2>
        <p className="mt-1 text-xs font-medium text-white/85">
          {selectedScenario.titleEn}
        </p>
        <p className="mt-1.5 text-xs text-white/80">
          {selectedScenario.descriptionZh}
        </p>

        {/* 精简难度胶囊 */}
        <div className="mt-4 inline-flex rounded-full bg-black/15 p-1">
          {LEVEL_OPTIONS.map((opt) => {
            const active = level === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevel(opt.id)}
                className={`rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  active
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-white/85 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* 主行动按钮 */}
        <button
          type="button"
          onClick={() => startPractice()}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-bold text-slate-900 shadow-sm transition active:scale-[0.99] hover:bg-slate-50"
        >
          <Play className="h-4 w-4 fill-current" />
          开始今日练习
        </button>

        {/* 两个轻量辅助入口：换场景模块 / 预习词袋 */}
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setScenarioDrawerOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2.5 text-xs font-semibold text-white ring-1 ring-white/20 transition active:scale-95 hover:bg-white/25"
          >
            <Layers className="h-3.5 w-3.5" />
            换个场景 / 选模块
          </button>

          <button
            type="button"
            onClick={() => setVocabOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/15 py-2.5 text-xs font-semibold text-white ring-1 ring-white/20 transition active:scale-95 hover:bg-white/25"
          >
            <BookOpen className="h-3.5 w-3.5" />
            预习本课词袋
          </button>
        </div>
      </section>

      {/* 快捷扩展入口：自定义任意场景 + 投喂今日课本 */}
      <div className="mt-3.5 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setCustomSceneOpen(true)}
          className="flex items-center justify-center gap-1.5 rounded-2xl border border-violet-200 bg-violet-50/70 py-2.5 text-xs font-bold text-violet-700 transition active:scale-95 hover:bg-violet-100/70"
        >
          <Wand2 className="h-3.5 w-3.5" />
          自定义任意场景
        </button>

        <button
          type="button"
          onClick={() => setTextbookOpen((prev) => !prev)}
          className={`flex items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold transition active:scale-95 ${
            textbookText.trim()
              ? "border-emerald-300 bg-emerald-50 text-emerald-800"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          {textbookText.trim() ? "已投喂课本词 ✓" : "投喂课本 / 单词"}
        </button>
      </div>

      {/* 可折叠：今日课本/单词投喂框 */}
      {textbookOpen && (
        <div className="mt-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-800">
              今日课本单词 / 句型 / 口语题（可选）
            </p>
            {textbookText.trim() && (
              <button
                type="button"
                onClick={() => {
                  setTextbookText("");
                  saveTextbookInput("");
                }}
                className="text-[11px] font-semibold text-rose-500"
              >
                清空
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={textbookText}
            onChange={(e) => {
              setTextbookText(e.target.value);
              saveTextbookInput(e.target.value);
            }}
            placeholder="贴入本周课本单词、句型或口语题（如：prefer, balanced diet, in order to），AI 会在聊天里引导你用出来并抽查..."
            className="mt-2 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>
      )}

      {/* 进度轻提示 */}
      <div className="mt-3 flex items-center justify-between px-1 text-xs text-slate-400">
        <span>
          {trackConfig.label}进度：已练 {completedIds.length} /{" "}
          {trackScenarios.length} 课
        </span>
        <button
          type="button"
          onClick={() => setScenarioDrawerOpen(true)}
          className="font-semibold text-indigo-600"
        >
          查看全部课程 →
        </button>
      </div>

      {/* 昨日遗留话题：仅当昨天有复盘记录时才出现，避免空文案占位 */}
      {starters.length > 0 && (
        <section className="mt-6 space-y-2.5">
          <h3 className="text-xs font-bold text-slate-700">
            昨日复盘 · 延续话题开聊
          </h3>
          <div className="space-y-2">
            {starters.slice(0, 3).map((starter, idx) => (
              <button
                key={`${starter.topicTitleZh}-${idx}`}
                type="button"
                onClick={() => startPractice(starter)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-3.5 text-left shadow-2xs transition active:scale-[0.99] hover:border-amber-300"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {idx + 1}. {starter.topicTitleZh}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                    {starter.openingQuestionEn}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-amber-600" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 抽屉：场景模块选择器 */}
      <ScenarioDrawer
        open={scenarioDrawerOpen}
        track={track}
        selectedId={selectedScenario.id}
        completedIds={completedIds}
        onClose={() => setScenarioDrawerOpen(false)}
        onSelect={(scenario) => setSelectedScenario(scenario)}
      />

      {/* 抽屉：《专属表达 / 句库》 */}
      <LibraryDrawer
        open={libraryOpen}
        chunks={library}
        onClose={() => setLibraryOpen(false)}
        onMaster={(id) => setLibrary(incrementChunkMastered(id))}
        onChangeFrequency={(id, freq) =>
          setLibrary(updateChunkFrequency(id, freq))
        }
        onDelete={(id) => setLibrary(removeLibraryChunk(id))}
      />

      {/* 抽屉：自定义任意场景 + 即时生成高频对话句袋 */}
      <CustomSceneDrawer
        open={customSceneOpen}
        track={track}
        level={level}
        onClose={() => {
          setCustomSceneOpen(false);
          setLibrary(getLibraryChunks());
        }}
        onSpeak={(text) => void speakPreview(text)}
        onStartCustomScene={startCustomScene}
      />

      {/* 抽屉：本课高频词袋 */}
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
