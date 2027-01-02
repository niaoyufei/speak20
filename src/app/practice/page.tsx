"use client";

import { ReactNode, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookmarkPlus,
  Check,
  Languages,
  Sparkles,
  Volume2,
  Zap,
} from "lucide-react";
import DiagnosticCard from "@/components/DiagnosticCard";
import PhaseProgressBar from "@/components/PhaseProgressBar";
import VocabDrawer from "@/components/VocabDrawer";
import VoiceControlBar from "@/components/VoiceControlBar";
import WrapUpModal from "@/components/WrapUpModal";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { getScenarioById } from "@/lib/scenarios";
import {
  getAuthState,
  getCustomScenes,
  getLastWrapUp,
  getTextbookInput,
  markScenarioCompleted,
  pickDueReviewItems,
  recordDailyStreak,
  saveChunksToLibrary,
  saveLastWrapUp,
} from "@/lib/storage";
import { getTrackConfig } from "@/lib/tracks";
import {
  AgeTrack,
  ChatMessage,
  ChatResponsePayload,
  ChunkItem,
  HighlightPhrase,
  ProficiencyLevel,
  Scenario,
  SessionPhase,
  VoiceOptionId,
  WrapUpResult,
} from "@/lib/types";

function renderHighlightedContent(
  text: string,
  highlights: HighlightPhrase[] | undefined,
  onSelectPhrase: (phrase: HighlightPhrase) => void
): ReactNode {
  if (!highlights || highlights.length === 0) return text;

  const matches: Array<{ start: number; end: number; item: HighlightPhrase }> = [];
  const lowerText = text.toLowerCase();

  for (const item of highlights) {
    const key = item.phrase.trim();
    if (!key) continue;
    const idx = lowerText.indexOf(key.toLowerCase());
    if (idx !== -1) {
      const end = idx + key.length;
      const overlaps = matches.some(
        (m) => !(end <= m.start || idx >= m.end)
      );
      if (!overlaps) {
        matches.push({ start: idx, end, item });
      }
    }
  }

  if (matches.length === 0) return text;
  matches.sort((a, b) => a.start - b.start);

  const nodes: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((m, i) => {
    if (m.start > cursor) {
      nodes.push(text.slice(cursor, m.start));
    }
    const snippet = text.slice(m.start, m.end);
    nodes.push(
      <button
        key={`${m.start}-${i}`}
        type="button"
        onClick={() => onSelectPhrase(m.item)}
        className="mx-0.5 inline rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-800 underline decoration-indigo-300 decoration-dotted underline-offset-2 transition hover:bg-indigo-100"
      >
        {snippet}
      </button>
    );
    cursor = m.end;
  });

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}

function PracticeSessionInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const trackParam = searchParams.get("track");
  const trackConfig = getTrackConfig(trackParam);
  const track: AgeTrack = trackConfig.id;
  const scenarioId = searchParams.get("scenario");
  const customSceneId = searchParams.get("customSceneId");
  const levelParam = searchParams.get("level") as ProficiencyLevel | null;
  const level: ProficiencyLevel =
    levelParam === "beginner" ||
    levelParam === "intermediate" ||
    levelParam === "advanced"
      ? levelParam
      : "intermediate";
  const starterQuestion = searchParams.get("starterQuestion");
  const starterTopic = searchParams.get("starterTopic");

  const [scenario, setScenario] = useState<Scenario>(() =>
    getScenarioById(scenarioId, track)
  );
  const [isCustomScenario, setIsCustomScenario] = useState(false);
  const [textbookInput, setTextbookInput] = useState("");
  const [dueReviewItems, setDueReviewItems] = useState<ChunkItem[]>([]);
  const [savedSentenceIds, setSavedSentenceIds] = useState<Set<string>>(
    new Set()
  );

  const warmupEndSeconds = trackConfig.warmupMinutes * 60;
  const roleplayEndSeconds =
    (trackConfig.warmupMinutes + trackConfig.roleplayMinutes) * 60;
  const sessionTotalSeconds = trackConfig.totalMinutes * 60;

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [phase, setPhase] = useState<SessionPhase>("WARMUP");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [processingStage, setProcessingStage] = useState<
    "idle" | "transcribing" | "thinking"
  >("idle");
  const isProcessing = processingStage !== "idle";
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [hintWord, setHintWord] = useState<string | null>(null);
  const [hintLoading, setHintLoading] = useState(false);

  // 仅控制单条气泡的中文译文显示/隐藏（默认隐藏，点句尾「译」展开）
  const [revealedIds, setRevealedIds] = useState<Set<string>>(new Set());

  // 点击高亮词块后展示释义和收藏提示
  const [activePhraseMap, setActivePhraseMap] = useState<
    Record<string, HighlightPhrase>
  >({});
  const [savedPhrases, setSavedPhrases] = useState<Set<string>>(new Set());

  // 音色、语速与场景词袋抽屉（幼儿/小学默认 0.85x 慢速）
  const [voice, setVoice] = useState<VoiceOptionId>("en-US-JennyNeural");
  const [speechRate, setSpeechRate] = useState<number>(trackConfig.defaultRate);
  const [vocabOpen, setVocabOpen] = useState(false);

  // 识别后先入框可修改再发送（可一键切回“说完直发”）
  const [reviewBeforeSend, setReviewBeforeSend] = useState(true);
  const [draftText, setDraftText] = useState("");

  const [diagnoseUserTurns, setDiagnoseUserTurns] = useState(0);
  const [yesterdayChunks, setYesterdayChunks] = useState<ChunkItem[]>([]);
  const [wrapUpResult, setWrapUpResult] = useState<WrapUpResult | null>(null);
  const [wrapUpOpen, setWrapUpOpen] = useState(false);
  const [streakDays, setStreakDays] = useState(1);

  // 柔性延时机制：到点不硬切，弹出温和提示让用户决定「+3分钟继续聊」或「进入下一阶段」
  const [roleplayExtraSec, setRoleplayExtraSec] = useState(0);
  const [totalExtraSec, setTotalExtraSec] = useState(0);
  const [timeUpPrompt, setTimeUpPrompt] = useState<"ROLEPLAY" | "SESSION" | null>(
    null
  );

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const sharedAudioRef = useRef<HTMLAudioElement | null>(null);
  const ttsBlobCacheRef = useRef<Map<string, string>>(new Map());
  const isRecordingRef = useRef(false);
  const phaseTriggeredRef = useRef<Set<SessionPhase>>(new Set(["WARMUP"]));
  const userTurnCountRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  messagesRef.current = messages;

  // 极短静音 WAV，用于在用户点击发送/按钮的同步手势里解锁 iOS Safari 音频自动播放
  const SILENT_WAV =
    "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  const ensureAudioElement = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!sharedAudioRef.current) {
      const audio = new Audio();
      audio.setAttribute("playsinline", "true");
      sharedAudioRef.current = audio;
    }
    return sharedAudioRef.current;
  }, []);

  const stopAllAudio = useCallback(() => {
    isRecordingRef.current = true;
    if (sharedAudioRef.current) {
      sharedAudioRef.current.pause();
      sharedAudioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const unlockAudioForMobile = useCallback(() => {
    isRecordingRef.current = false;
    const audio = ensureAudioElement();
    if (!audio) return;
    try {
      audio.src = SILENT_WAV;
      audio.muted = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            audio.pause();
            audio.muted = false;
          })
          .catch(() => {
            audio.muted = false;
          });
      }
    } catch {
      audio.muted = false;
    }
  }, [ensureAudioElement]);

  const fetchTtsUrl = useCallback(
    async (text: string): Promise<string | null> => {
      const clean = text.trim();
      if (!clean) return null;
      const cacheKey = `${voice}|${speechRate}|${clean}`;
      const cached = ttsBlobCacheRef.current.get(cacheKey);
      if (cached) return cached;

      try {
        const res = await fetchWithTimeout(
          "/api/tts",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: clean, voice, rate: speechRate }),
          },
          18000
        );
        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.includes("audio/mpeg")) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          ttsBlobCacheRef.current.set(cacheKey, url);
          return url;
        }
      } catch {
        // fallback handled by caller
      }
      return null;
    },
    [speechRate, voice]
  );

  // 朗读英文：复用已解锁的同一 audio 实例直接播放（彻底解决 iOS Safari 延迟/拦截问题）
  const speakEnglish = useCallback(
    async (text: string, isUserClick = false) => {
      if (!text.trim() || typeof window === "undefined") return;
      if (isUserClick) {
        isRecordingRef.current = false;
      }

      const audio = ensureAudioElement();
      if (audio) {
        audio.pause();
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      const fallbackSpeak = () => {
        if (isRecordingRef.current) return;
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = voice.startsWith("en-GB") ? "en-GB" : "en-US";
        utter.rate = speechRate;
        window.speechSynthesis.speak(utter);
      };

      const url = await fetchTtsUrl(text);
      // 如果在拉取音频期间用户已经开始录音了，不要抢话播放
      if (isRecordingRef.current) return;

      if (url && audio) {
        try {
          audio.muted = false;
          audio.src = url;
          audio.currentTime = 0;
          await audio.play();
          return;
        } catch {
          // 仅当浏览器策略阻止自动播放时静默跳过，不再触发 speechSynthesis 排队导致下次点击突然出声
          return;
        }
      }

      // 仅当 /api/tts 真实失败且是用户主动点击或未录音时降级系统朗读
      if (isUserClick) {
        fallbackSpeak();
      }
    },
    [ensureAudioElement, fetchTtsUrl, speechRate, voice]
  );

  // 初始化检查暗号 + 读取昨日词块 + 开场破冰问题
  useEffect(() => {
    const auth = getAuthState();
    if (!auth?.verified) {
      router.replace("/");
      return;
    }

    const last = getLastWrapUp();
    if (last?.chunks?.length) {
      setYesterdayChunks(last.chunks);
    }

    // 加载今日课本投喂与按自定义频率到期应抽查的句子/词块
    setTextbookInput(getTextbookInput());
    setDueReviewItems(pickDueReviewItems(3));

    // 如果是从“自定义任意场景”进入，加载对应的场景与高频对话句袋
    let activeCustomOpening: { en: string; zh: string } | null = null;
    if (customSceneId) {
      const foundCustom = getCustomScenes().find((s) => s.id === customSceneId);
      if (foundCustom) {
        setIsCustomScenario(true);
        setScenario({
          id: foundCustom.id,
          track: foundCustom.track,
          number: 0,
          titleZh: foundCustom.titleZh,
          titleEn: foundCustom.titleEn,
          descriptionZh: foundCustom.promptZh,
          category: "自定义",
          openingLineEn: foundCustom.openingLineEn,
          openingLineZh: foundCustom.openingLineZh,
          mockHints: ["actually", "prefer", "could you"],
          mockUserSamples: foundCustom.sentences.slice(0, 3).map((s) => s.example),
          mockCoachReplies: [
            {
              en: "That sounded super natural! Tell me a bit more—what would you say next?",
              zh: "说得超级自然！再多聊一点——接下来你会怎么说？",
            },
          ],
          vocab: foundCustom.sentences,
        });
        activeCustomOpening = {
          en: foundCustom.openingLineEn,
          zh: foundCustom.openingLineZh,
        };
      }
    }

    const defaultOpening = activeCustomOpening
      ? activeCustomOpening
      : track === "preschool"
        ? {
            en: "Hi little friend! Ready to play? Are you happy today?",
            zh: "嗨小朋友！准备好一起玩英语了吗？你今天开心吗？",
          }
        : track === "primary"
        ? {
            en: "Hi there! Ready for our fun English chat? What made you smile today?",
            zh: "嗨！准备好开始有趣的英语聊天了吗？今天有什么让你开心的事呀？",
          }
        : track === "junior"
        ? {
            en: "Hey! Let's warm up for our oral practice. Tell me one interesting thing from school or life today!",
            zh: "嗨！我们先热个身。跟我聊聊今天学校或生活里发生的一件有趣小事吧！",
          }
        : {
            en: "Hey! Ready for our 20-minute chat? Tell me one small thing that happened to you today.",
            zh: "嗨！准备好开始今天 20 分钟的英语聊天了吗？随便跟我聊聊今天发生的一件小事吧。",
          };

    const openingText = starterQuestion ? starterQuestion : defaultOpening.en;
    const openingZh = starterQuestion
      ? "（昨日延续话题开场，点击上方或尝试直接用英文回答吧）"
      : defaultOpening.zh;

    const initMsg: ChatMessage = {
      id: `init-${Date.now()}`,
      role: "assistant",
      content: openingText,
      translationZh: openingZh,
      phase: "WARMUP",
      timestamp: Date.now(),
    };
    setMessages([initMsg]);
    // 后台预加载开场白真人语音，点开即播（不阻塞界面）
    void fetchTtsUrl(openingText);
  }, [customSceneId, fetchTtsUrl, router, starterQuestion, track]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  useEffect(() => {
    return () => {
      if (sharedAudioRef.current) {
        sharedAudioRef.current.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // 调用 /api/chat
  const requestCoach = useCallback(
    async (
      nextPhase: SessionPhase,
      history: ChatMessage[],
      nextDiagnoseTurn: number
    ) => {
      setProcessingStage("thinking");
      setErrorBanner(null);
      try {
        const compactHistory = history
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
          }));

        const res = await fetchWithTimeout(
          "/api/chat",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              messages: compactHistory,
              phase: nextPhase,
              scenarioId: scenario.id,
              customScenario: isCustomScenario
                ? {
                    titleZh: scenario.titleZh,
                    titleEn: scenario.titleEn,
                    descriptionZh: scenario.descriptionZh,
                  }
                : undefined,
              textbookInput: textbookInput || undefined,
              track,
              level,
              yesterdayChunks,
              dueReviewItems,
              mode: "chat",
              diagnoseTurn: nextDiagnoseTurn,
            }),
          },
          20000
        );

        const data = (await res.json()) as ChatResponsePayload;
        if (!res.ok || data.error) {
          throw new Error(data.error || "AI 教练暂时无响应，请稍后重试。");
        }

        if (nextPhase === "WRAP_UP" && data.wrapUp) {
          saveLastWrapUp(data.wrapUp);
          markScenarioCompleted(track, scenario.id);
          const streak = recordDailyStreak();
          setStreakDays(streak);
          setWrapUpResult(data.wrapUp);
          setWrapUpOpen(true);
          if (data.wrapUp.praiseEn) {
            void speakEnglish(data.wrapUp.praiseEn);
          }
          // 静默上报本次练习记录到云端后台（时长/轮数/完成度/学段）
          void fetch("/api/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              track,
              scenarioTitle: scenario.titleZh,
              durationSeconds: elapsedSeconds,
              turnsCount: userTurnCountRef.current,
              completionRate: data.wrapUp.completionRate,
              streakDays: streak,
            }),
          }).catch(() => {});
          return true;
        }

        if (data.reply) {
          const aiMsg: ChatMessage = {
            id: `ai-${Date.now()}`,
            role: "assistant",
            content: data.reply,
            translationZh: data.translationZh,
            highlights: data.highlights,
            phase: nextPhase,
            timestamp: Date.now(),
            isSpotCheck: Boolean(data.isSpotCheck || nextPhase === "SPOT_CHECK"),
            diagnosticRewrites: data.diagnosticRewrites,
          };
          setMessages((prev) => [...prev, aiMsg]);
          void speakEnglish(data.reply);
          return true;
        }
        return false;
      } catch (err) {
        setErrorBanner(
          err instanceof Error ? err.message : "网络异常，请点击重试。"
        );
        return false;
      } finally {
        setProcessingStage("idle");
      }
    },
    [
      dueReviewItems,
      isCustomScenario,
      level,
      scenario.descriptionZh,
      scenario.id,
      scenario.titleEn,
      scenario.titleZh,
      speakEnglish,
      textbookInput,
      track,
      yesterdayChunks,
    ]
  );

  // 触发阶段切换
  const enterPhase = useCallback(
    (targetPhase: SessionPhase, forceTimeSeconds?: number) => {
      if (typeof forceTimeSeconds === "number") {
        setElapsedSeconds(forceTimeSeconds);
      }
      setPhase(targetPhase);
      setHintWord(null);

      if (phaseTriggeredRef.current.has(targetPhase)) return;
      phaseTriggeredRef.current.add(targetPhase);

      if (targetPhase === "ROLEPLAY") {
        const divider: ChatMessage = {
          id: `sys-roleplay-${Date.now()}`,
          role: "system",
          content: `已进入阶段二 · 场景实战：${scenario.titleZh}（${scenario.titleEn}）`,
          phase: "ROLEPLAY",
          timestamp: Date.now(),
        };
        const opening: ChatMessage = {
          id: `ai-roleplay-${Date.now() + 1}`,
          role: "assistant",
          content: scenario.openingLineEn,
          translationZh: scenario.openingLineZh,
          phase: "ROLEPLAY",
          timestamp: Date.now() + 1,
        };
        setMessages((prev) => [...prev, divider, opening]);
        void speakEnglish(scenario.openingLineEn);
        return;
      }

      if (targetPhase === "DIAGNOSE") {
        const divider: ChatMessage = {
          id: `sys-diagnose-${Date.now()}`,
          role: "system",
          content: "已进入阶段三 · 停顿诊断与地道升级（交互 2 轮后自动突击抽查）",
          phase: "DIAGNOSE",
          timestamp: Date.now(),
        };
        const nextHistory = [...messagesRef.current, divider];
        setMessages(nextHistory);
        void requestCoach("DIAGNOSE", nextHistory, 0);
        return;
      }

      if (targetPhase === "SPOT_CHECK") {
        const divider: ChatMessage = {
          id: `sys-spot-${Date.now()}`,
          role: "system",
          content: "⚡ 状态机自动触发 · 突击抽查（Spot-Check）",
          phase: "SPOT_CHECK",
          timestamp: Date.now(),
          isSpotCheck: true,
        };
        const nextHistory = [...messagesRef.current, divider];
        setMessages(nextHistory);
        void requestCoach("SPOT_CHECK", nextHistory, 2);
        return;
      }

      if (targetPhase === "WRAP_UP") {
        void requestCoach("WRAP_UP", messagesRef.current, diagnoseUserTurns);
      }
    },
    [
      diagnoseUserTurns,
      requestCoach,
      scenario.openingLineEn,
      scenario.openingLineZh,
      scenario.titleEn,
      scenario.titleZh,
      speakEnglish,
    ]
  );

  // 动态倒计时：Warmup 柔和切入 Roleplay；Roleplay/整场到点不硬切，弹出「+3分钟继续聊 / 进入下一阶段」
  useEffect(() => {
    if (phase === "WRAP_UP") return;

    const effectiveRoleplayEnd = roleplayEndSeconds + roleplayExtraSec;
    const effectiveSessionEnd =
      sessionTotalSeconds + roleplayExtraSec + totalExtraSec;

    const timer = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (next === warmupEndSeconds && !phaseTriggeredRef.current.has("ROLEPLAY")) {
          queueMicrotask(() => enterPhase("ROLEPLAY"));
        } else if (
          next === effectiveRoleplayEnd &&
          phase === "ROLEPLAY" &&
          !phaseTriggeredRef.current.has("DIAGNOSE")
        ) {
          queueMicrotask(() => setTimeUpPrompt("ROLEPLAY"));
        } else if (
          next === effectiveSessionEnd &&
          !phaseTriggeredRef.current.has("WRAP_UP")
        ) {
          queueMicrotask(() => setTimeUpPrompt("SESSION"));
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [
    enterPhase,
    phase,
    roleplayEndSeconds,
    roleplayExtraSec,
    sessionTotalSeconds,
    totalExtraSec,
    warmupEndSeconds,
  ]);

  async function handleUserUtterance(text: string, existingPlaceholderId?: string) {
    const clean = text.trim();
    if (!clean) return;

    setHintWord(null);
    userTurnCountRef.current += 1;

    const userMsg: ChatMessage = {
      id: existingPlaceholderId || `user-${Date.now()}`,
      role: "user",
      content: clean,
      phase,
      timestamp: Date.now(),
    };

    const nextHistory = existingPlaceholderId
      ? messagesRef.current.map((m) =>
          m.id === existingPlaceholderId ? userMsg : m
        )
      : [...messagesRef.current, userMsg];

    messagesRef.current = nextHistory;
    setMessages(nextHistory);
    // 让浏览器立刻把你刚识别出的英文气泡渲染出来，再开始显示“AI 正在思考”
    await new Promise((resolve) => requestAnimationFrame(resolve));

    if (phase === "DIAGNOSE") {
      const nextDiagnoseTurns = diagnoseUserTurns + 1;

      if (nextDiagnoseTurns >= 2 && !phaseTriggeredRef.current.has("SPOT_CHECK")) {
        const divider: ChatMessage = {
          id: `sys-spot-${Date.now() + 1}`,
          role: "system",
          content: "⚡ 已完成 2 轮诊断练习 · 状态机自动注入「突击抽查」",
          phase: "SPOT_CHECK",
          timestamp: Date.now() + 1,
          isSpotCheck: true,
        };
        const withDivider = [...nextHistory, divider];
        const ok = await requestCoach("SPOT_CHECK", withDivider, nextDiagnoseTurns);
        if (ok) {
          phaseTriggeredRef.current.add("SPOT_CHECK");
          setPhase("SPOT_CHECK");
          setDiagnoseUserTurns(nextDiagnoseTurns);
          setMessages((prev) => {
            const lastAi = prev[prev.length - 1];
            return [...nextHistory, divider, ...(lastAi?.role === "assistant" ? [lastAi] : [])];
          });
        }
        return;
      }

      const ok = await requestCoach("DIAGNOSE", nextHistory, nextDiagnoseTurns);
      if (ok) {
        setDiagnoseUserTurns(nextDiagnoseTurns);
      }
      return;
    }

    if (phase === "SPOT_CHECK") {
      const nextTurn = diagnoseUserTurns + 1;
      const ok = await requestCoach("SPOT_CHECK", nextHistory, nextTurn);
      if (ok) {
        setDiagnoseUserTurns(nextTurn);
      }
      return;
    }

    await requestCoach(phase, nextHistory, diagnoseUserTurns);
  }

  async function handleSendAudio(blob: Blob, mimeType: string) {
    const placeholderId = !reviewBeforeSend ? `user-stt-${Date.now()}` : null;
    if (placeholderId) {
      const placeholderMsg: ChatMessage = {
        id: placeholderId,
        role: "user",
        content: "🎙️ 正在识别你说的英文...",
        phase,
        timestamp: Date.now(),
      };
      const withPlaceholder = [...messagesRef.current, placeholderMsg];
      messagesRef.current = withPlaceholder;
      setMessages(withPlaceholder);
    }

    setProcessingStage("transcribing");
    setErrorBanner(null);

    try {
      const formData = new FormData();
      const ext = mimeType.includes("mp4") ? "m4a" : "webm";
      formData.append("file", blob, `recording.${ext}`);
      formData.append("phase", phase);
      formData.append("scenarioId", scenario.id);
      formData.append("turnIndex", String(userTurnCountRef.current));

      const res = await fetchWithTimeout(
        "/api/stt",
        {
          method: "POST",
          body: formData,
        },
        25000
      );
      const data = (await res.json()) as { text?: string; error?: string };

      if (!res.ok || !data.text) {
        throw new Error(data.error || "语音转文字失败，请重试。");
      }

      if (reviewBeforeSend) {
        // 先改字再发模式：识别完直接填入底部可编辑框，方便修改错词后点发送
        setDraftText((prev) =>
          prev.trim() ? `${prev.trim()} ${data.text}` : data.text || ""
        );
        setProcessingStage("idle");
        return;
      }

      // 说完直发模式：立刻替换占位气泡并发送给 AI
      await handleUserUtterance(data.text, placeholderId ?? undefined);
    } catch (err) {
      if (placeholderId) {
        const cleaned = messagesRef.current.filter((m) => m.id !== placeholderId);
        messagesRef.current = cleaned;
        setMessages(cleaned);
      }
      setProcessingStage("idle");
      setErrorBanner(
        err instanceof Error ? err.message : "语音识别失败，请重试。"
      );
    }
  }

  async function handleRequestHint() {
    if (hintLoading || isProcessing) return;
    setHintLoading(true);
    setErrorBanner(null);
    try {
      const compactHistory = messagesRef.current
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        }));

      const res = await fetchWithTimeout("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: compactHistory,
          phase,
          scenarioId: scenario.id,
          track,
          level,
          mode: "hint",
        }),
      });
      const data = (await res.json()) as ChatResponsePayload;
      if (!res.ok || !data.hintWord) {
        throw new Error(data.error || "暂时没拿到提示词，请重试。");
      }
      setHintWord(data.hintWord);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "获取卡壳提示失败，请重试。"
      );
    } finally {
      setHintLoading(false);
    }
  }

  function handleFastForward() {
    if (phase === "WARMUP") {
      enterPhase("ROLEPLAY", warmupEndSeconds);
    } else if (phase === "ROLEPLAY") {
      enterPhase("DIAGNOSE", roleplayEndSeconds);
    } else if (phase === "DIAGNOSE") {
      enterPhase("SPOT_CHECK", Math.min(sessionTotalSeconds - 30, roleplayEndSeconds + 60));
    } else if (phase === "SPOT_CHECK") {
      enterPhase("WRAP_UP", sessionTotalSeconds);
    }
  }

  function toggleSingleTranslation(id: string) {
    setRevealedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handleSaveHighlight(item: HighlightPhrase, fallbackExample: string) {
    saveChunksToLibrary(
      [
        {
          phrase: item.phrase,
          meaningZh: item.meaningZh,
          example: item.example || fallbackExample,
        },
      ],
      { kind: "chunk", defaultFrequency: "medium" }
    );
    setSavedPhrases((prev) => new Set(prev).add(item.phrase));
  }

  function handleBookmarkAiSentence(msg: ChatMessage) {
    saveChunksToLibrary(
      [
        {
          phrase: msg.content,
          meaningZh: msg.translationZh || `${scenario.titleZh} · 对话收藏句`,
          example: msg.content,
        },
      ],
      { kind: "sentence", defaultFrequency: "medium" }
    );
    setSavedSentenceIds((prev) => new Set(prev).add(msg.id));
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#f6f7fb]">
      <PhaseProgressBar
        elapsedSeconds={elapsedSeconds}
        phase={phase}
        trackConfig={trackConfig}
        scenarioTitleZh={scenario.titleZh}
        diagnoseTurns={diagnoseUserTurns}
        voice={voice}
        speechRate={speechRate}
        onBack={() => router.push("/")}
        onFastForward={handleFastForward}
        onJumpDiagnose={() => enterPhase("DIAGNOSE", roleplayEndSeconds)}
        onWrapUpNow={() => {
          if (wrapUpResult) {
            setWrapUpOpen(true);
          } else {
            enterPhase("WRAP_UP", sessionTotalSeconds);
          }
        }}
        onOpenVocab={() => setVocabOpen(true)}
        onChangeVoice={(v) => setVoice(v)}
        onChangeRate={(r) => setSpeechRate(r)}
      />

      {starterTopic && (
        <div className="mx-3.5 mt-2.5 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800 ring-1 ring-amber-200/70">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-500" />
          <span className="truncate">
            昨日延续话题：<strong>{starterTopic}</strong>（已静默注入昨日词块）
          </span>
        </div>
      )}

      {errorBanner && (
        <div className="mx-3.5 mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 ring-1 ring-rose-200">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="shrink-0 font-semibold underline"
          >
            知道了
          </button>
        </div>
      )}

      {/* 对话消息流 */}
      <main className="flex-1 space-y-3.5 overflow-y-auto px-3.5 py-4">
        {messages.map((msg) => {
          if (msg.role === "system") {
            return (
              <div key={msg.id} className="flex justify-center py-1">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold ${
                    msg.isSpotCheck
                      ? "bg-rose-100 text-rose-700 ring-1 ring-rose-200"
                      : "bg-slate-200/70 text-slate-600"
                  }`}
                >
                  {msg.isSpotCheck && <Zap className="h-3 w-3" />}
                  {msg.content}
                </span>
              </div>
            );
          }

          if (msg.role === "user") {
            return (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[82%] rounded-2xl rounded-br-md bg-indigo-600 px-3.5 py-2.5 text-sm leading-relaxed text-white shadow-xs">
                  {msg.content}
                </div>
              </div>
            );
          }

          const isZhVisible = revealedIds.has(msg.id);
          const selectedPhrase = activePhraseMap[msg.id];

          return (
            <div key={msg.id} className="space-y-2">
              {msg.diagnosticRewrites && msg.diagnosticRewrites.length > 0 && (
                <DiagnosticCard
                  rewrites={msg.diagnosticRewrites}
                  scenarioId={scenario.id}
                  track={track}
                  level={level}
                  onSpeak={(text) => void speakEnglish(text, true)}
                />
              )}

              <div className="flex items-start gap-2">
                <div
                  className={`max-w-[88%] rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-sm leading-relaxed shadow-2xs ${
                    msg.isSpotCheck
                      ? "border-rose-200 bg-rose-50/70 text-slate-900"
                      : "border-slate-200/80 bg-white text-slate-800"
                  }`}
                >
                  {msg.isSpotCheck && (
                    <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Zap className="h-2.5 w-2.5" />
                      突击抽查 Spot-Check
                    </div>
                  )}

                  {/* 英文内容 + 句尾紧跟单句「译」开关 */}
                  <p>
                    {renderHighlightedContent(
                      msg.content,
                      msg.highlights,
                      (phrase) =>
                        setActivePhraseMap((prev) => ({
                          ...prev,
                          [msg.id]: phrase,
                        }))
                    )}
                    {msg.translationZh && (
                      <button
                        type="button"
                        onClick={() => toggleSingleTranslation(msg.id)}
                        title={isZhVisible ? "隐藏本句中文" : "查看本句中文"}
                        className={`ml-1.5 inline-flex align-middle items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold transition active:scale-95 ${
                          isZhVisible
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        }`}
                      >
                        <Languages className="h-2.5 w-2.5" />
                        译
                      </button>
                    )}
                  </p>

                  {/* 点击高亮词块后的轻量释义条 */}
                  {selectedPhrase && (
                    <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-indigo-50/80 px-2.5 py-1.5 text-xs text-indigo-900 ring-1 ring-indigo-100">
                      <div className="min-w-0 flex-1">
                        <span className="font-bold">{selectedPhrase.phrase}</span>
                        <span className="mx-1 text-indigo-400">·</span>
                        <span>{selectedPhrase.meaningZh}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSaveHighlight(selectedPhrase, msg.content)
                        }
                        disabled={savedPhrases.has(selectedPhrase.phrase)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          savedPhrases.has(selectedPhrase.phrase)
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-white text-indigo-700 ring-1 ring-indigo-200"
                        }`}
                      >
                        {savedPhrases.has(selectedPhrase.phrase) ? (
                          <>
                            <Check className="h-2.5 w-2.5" />
                            已存
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="h-2.5 w-2.5" />
                            收藏
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* 单句中文译文（点句尾「译」展开/收起） */}
                  {msg.translationZh && isZhVisible && (
                    <p className="mt-2 border-t border-slate-100 pt-1.5 text-xs leading-relaxed text-slate-500">
                      {msg.translationZh}
                    </p>
                  )}

                  {/* 气泡底部：一键收藏整句 + 真人朗读 */}
                  <div className="mt-2 flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBookmarkAiSentence(msg)}
                      disabled={savedSentenceIds.has(msg.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                        savedSentenceIds.has(msg.id)
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                      }`}
                    >
                      {savedSentenceIds.has(msg.id) ? (
                        <>
                          <Check className="h-3 w-3" />
                          已存句库
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3 w-3" />
                          收藏句子
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void speakEnglish(msg.content, true)}
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 active:scale-95 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Volume2 className="h-3 w-3" />
                      再听一遍
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {processingStage === "thinking" && (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-indigo-400" />
            <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:120ms]" />
            <span className="inline-block h-2 w-2 animate-bounce rounded-full bg-indigo-400 [animation-delay:240ms]" />
            <span>AI 私教正在组织回复...</span>
          </div>
        )}

        <div ref={scrollEndRef} />
      </main>

      {/* 柔性延时提示条：到点不硬打断，允许 +3 分钟继续聊 */}
      {timeUpPrompt && (
        <div className="mx-3.5 mb-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 shadow-xs">
          <span className="font-semibold">
            {timeUpPrompt === "ROLEPLAY"
              ? "⏰ 场景实战时间到啦"
              : "⏰ 今日练习时间到啦"}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (timeUpPrompt === "ROLEPLAY") {
                  setRoleplayExtraSec((s) => s + 180);
                } else {
                  setTotalExtraSec((s) => s + 180);
                }
                setTimeUpPrompt(null);
              }}
              className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 ring-1 ring-amber-300 active:scale-95"
            >
              +3 分钟继续聊
            </button>
            <button
              type="button"
              onClick={() => {
                const mode = timeUpPrompt;
                setTimeUpPrompt(null);
                if (mode === "ROLEPLAY") {
                  enterPhase("DIAGNOSE");
                } else {
                  enterPhase("WRAP_UP");
                }
              }}
              className="rounded-full bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white active:scale-95"
            >
              {timeUpPrompt === "ROLEPLAY" ? "进入诊断" : "生成复盘"}
            </button>
          </div>
        </div>
      )}

      {/* 底部防抢话录音控制区 */}
      <VoiceControlBar
        disabled={phase === "WRAP_UP"}
        isProcessing={isProcessing}
        processingLabel={
          processingStage === "transcribing"
            ? "正在识别你说的英文..."
            : "AI 教练正在思考..."
        }
        hintWord={hintWord}
        hintLoading={hintLoading}
        reviewBeforeSend={reviewBeforeSend}
        draftText={draftText}
        onChangeDraft={setDraftText}
        onToggleReviewMode={() => setReviewBeforeSend((prev) => !prev)}
        onRequestHint={() => void handleRequestHint()}
        onClearHint={() => setHintWord(null)}
        onUnlockAudio={unlockAudioForMobile}
        onStopAudio={stopAllAudio}
        onSendAudio={(blob, mime) => void handleSendAudio(blob, mime)}
        onSendText={(text) => void handleUserUtterance(text)}
      />

      {/* 场景高频词袋抽屉 */}
      <VocabDrawer
        open={vocabOpen}
        scenario={scenario}
        defaultLevel={level}
        onClose={() => setVocabOpen(false)}
        onSpeak={(text) => void speakEnglish(text, true)}
      />

      {/* 阶段四：Wrap Up 复盘弹窗 */}
      <WrapUpModal
        open={wrapUpOpen}
        result={wrapUpResult}
        elapsedSeconds={elapsedSeconds}
        streakDays={streakDays}
        track={track}
        level={level}
        scenarioId={scenario.id}
        scenarioTitleZh={scenario.titleZh}
        onSpeak={(text) => void speakEnglish(text, true)}
        onClose={() => setWrapUpOpen(false)}
        onFinishHome={() => router.push("/")}
      />
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
        </div>
      }
    >
      <PracticeSessionInner />
    </Suspense>
  );
}
