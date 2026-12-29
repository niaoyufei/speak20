"use client";

import { useEffect, useState } from "react";
import {
  BookmarkPlus,
  Check,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import {
  deleteCustomScene,
  getCustomScenes,
  saveChunksToLibrary,
  saveCustomScene,
} from "@/lib/storage";
import { getTrackConfig } from "@/lib/tracks";
import {
  AgeTrack,
  ChatResponsePayload,
  CustomSceneRecord,
  ProficiencyLevel,
  VocabItem,
} from "@/lib/types";

interface CustomSceneDrawerProps {
  open: boolean;
  track: AgeTrack;
  level: ProficiencyLevel;
  onClose: () => void;
  onSpeak: (text: string) => void;
  onStartCustomScene: (scene: CustomSceneRecord) => void;
}

const EXAMPLE_PROMPTS: Record<AgeTrack, string[]> = {
  preschool: [
    "在家吃晚饭，鼓励小朋友吃青菜不挑食",
    "带宝宝去游乐场排队玩滑梯",
    "早上起床穿衣服刷牙准备去幼儿园",
  ],
  primary: [
    "在家餐桌聊今天在学校发生的趣事",
    "在书店挑一本喜欢的英文漫画书",
    "周末和同学约好去公园骑自行车",
  ],
  junior: [
    "和外国笔友聊中国校园生活和社团活动",
    "在咖啡店偶遇外教，聊最近看的一部电影",
    "家庭餐桌讨论合理使用手机与时间管理",
  ],
  adult: [
    "在家吃晚饭和家人朋友聊今天的工作与趣事",
    "国外餐厅点餐并沟通忌口与打包",
    "和海外客户线上开会同步项目进度与排期",
  ],
};

export default function CustomSceneDrawer({
  open,
  track,
  level,
  onClose,
  onSpeak,
  onStartCustomScene,
}: CustomSceneDrawerProps) {
  const [promptZh, setPromptZh] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentScene, setCurrentScene] = useState<CustomSceneRecord | null>(
    null
  );
  const [savedScenes, setSavedScenes] = useState<CustomSceneRecord[]>([]);
  const [savedSentenceSet, setSavedSentenceSet] = useState<Set<string>>(
    new Set()
  );

  const trackCfg = getTrackConfig(track);

  useEffect(() => {
    if (open) {
      setSavedScenes(getCustomScenes());
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  async function handleGenerate(customText?: string) {
    const clean = (customText ?? promptZh).trim();
    if (!clean || loading) return;
    setPromptZh(clean);
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [],
            phase: "ROLEPLAY",
            track,
            level,
            mode: "generate_scene",
            scenePromptZh: clean,
            generateCount: 9,
          }),
        },
        22000
      );
      const data = (await res.json()) as ChatResponsePayload;
      if (!res.ok || !data.generatedScene) {
        throw new Error(data.error || "生成失败，请换句话描述再试一次。");
      }

      const gen = data.generatedScene;
      const record: CustomSceneRecord = {
        id: `custom-${Date.now()}`,
        promptZh: clean,
        track,
        level,
        titleZh: gen.titleZh || clean.slice(0, 12),
        titleEn: gen.titleEn || "Custom Scene",
        openingLineEn: gen.openingLineEn,
        openingLineZh: gen.openingLineZh,
        sentences: gen.sentences,
        createdAt: new Date().toISOString(),
      };
      setCurrentScene(record);
      const updatedList = saveCustomScene(record);
      setSavedScenes(updatedList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "生成失败，请稍后重试。");
    } finally {
      setLoading(false);
    }
  }

  async function handleGenerateMore() {
    if (!currentScene || loadingMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const res = await fetchWithTimeout(
        "/api/chat",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: [],
            phase: "ROLEPLAY",
            track: currentScene.track,
            level: currentScene.level,
            mode: "generate_scene",
            scenePromptZh: currentScene.promptZh,
            existingSentences: currentScene.sentences.map((s) => s.example),
            generateCount: 5,
          }),
        },
        22000
      );
      const data = (await res.json()) as ChatResponsePayload;
      if (!res.ok || !data.generatedScene) {
        throw new Error(data.error || "追加失败，请稍后重试。");
      }
      const merged: CustomSceneRecord = {
        ...currentScene,
        sentences: [
          ...currentScene.sentences,
          ...data.generatedScene.sentences,
        ],
      };
      setCurrentScene(merged);
      setSavedScenes(saveCustomScene(merged));
    } catch (err) {
      setError(err instanceof Error ? err.message : "追加失败，请重试。");
    } finally {
      setLoadingMore(false);
    }
  }

  function handleBookmarkSentence(item: VocabItem) {
    saveChunksToLibrary(
      [
        {
          phrase: item.example,
          meaningZh: item.meaningZh,
          example: item.term,
        },
      ],
      { kind: "sentence", defaultFrequency: "medium" }
    );
    setSavedSentenceSet((prev) => new Set(prev).add(item.example));
  }

  function handleDeleteSaved(id: string) {
    const next = deleteCustomScene(id);
    setSavedScenes(next);
    if (currentScene?.id === id) {
      setCurrentScene(null);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px]">
      <div className="flex max-h-[90dvh] w-full max-w-[430px] flex-col rounded-t-3xl bg-white shadow-2xl">
        {/* 头部 */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Wand2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                自定义任意场景 · 即时句袋
              </h2>
              <p className="text-[11px] text-slate-500">
                按当前「{trackCfg.label}」自动生成高频地道对话整句
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭自定义场景"
            className="rounded-full p-2 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 内容区 */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* 输入框 */}
          <div className="space-y-2">
            <textarea
              rows={2}
              value={promptZh}
              onChange={(e) => setPromptZh(e.target.value)}
              placeholder="告诉 AI 你现在想练什么场景，例如：在家吃晚饭陪孩子聊天、带娃去游乐场排队、外面点餐问忌口..."
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
            />
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={!promptZh.trim() || loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3 text-xs font-bold text-white shadow-xs transition active:scale-[0.99] disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  AI 正在为你生成本场景高频对话句袋...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  生成高频对话句袋（8~10 句）
                </>
              )}
            </button>

            {/* 快捷灵感胶囊 */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {EXAMPLE_PROMPTS[track].map((eg) => (
                <button
                  key={eg}
                  type="button"
                  onClick={() => void handleGenerate(eg)}
                  disabled={loading}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  {eg}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
              {error}
            </p>
          )}

          {/* 生成结果：高频对话句袋 */}
          {currentScene && (
            <div className="space-y-3 rounded-2xl border border-indigo-200/80 bg-indigo-50/30 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {currentScene.titleZh}
                  </h3>
                  <p className="text-[11px] font-medium text-indigo-600">
                    {currentScene.titleEn} · 共 {currentScene.sentences.length} 句
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  已存常用
                </span>
              </div>

              <div className="space-y-2">
                {currentScene.sentences.map((item, idx) => {
                  const isSaved = savedSentenceSet.has(item.example);
                  return (
                    <div
                      key={`${item.example}-${idx}`}
                      className="rounded-xl border border-slate-200/80 bg-white p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <span className="inline-block rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            {item.term}
                          </span>
                          <p className="mt-1 text-xs font-semibold leading-relaxed text-slate-900">
                            {item.example}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.meaningZh}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSpeak(item.example)}
                          aria-label="朗读整句"
                          className="shrink-0 rounded-full bg-slate-100 p-1.5 text-slate-600 active:scale-95 hover:text-indigo-600"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleBookmarkSentence(item)}
                          disabled={isSaved}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            isSaved
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-2.5 w-2.5" />
                              已收藏（默认中频抽查）
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="h-2.5 w-2.5" />
                              收藏整句进句库
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => void handleGenerateMore()}
                disabled={loadingMore}
                className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-indigo-300 bg-white py-2 text-xs font-semibold text-indigo-700 active:scale-95 disabled:opacity-50"
              >
                {loadingMore ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {loadingMore ? "正在追加 5 句..." : "再来 5 句高频对话"}
              </button>
            </div>
          )}

          {/* 我保存过的常用自定义场景 */}
          {savedScenes.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold text-slate-700">
                我保存的常用场景（{savedScenes.length}）
              </h3>
              <div className="space-y-1.5">
                {savedScenes.map((scene) => (
                  <div
                    key={scene.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentScene(scene);
                        setPromptZh(scene.promptZh);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-slate-900">
                        {scene.titleZh}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">
                        {scene.sentences.length} 句高频对话 ·{" "}
                        {getTrackConfig(scene.track).label}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartCustomScene(scene)}
                      className="shrink-0 rounded-full bg-indigo-600 px-2.5 py-1 text-[10px] font-bold text-white active:scale-95"
                    >
                      去练
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(scene.id)}
                      aria-label="删除常用场景"
                      className="shrink-0 rounded-full p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 底部主操作 */}
        {currentScene && (
          <div className="border-t border-slate-100 px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
            <button
              type="button"
              onClick={() => onStartCustomScene(currentScene)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.99]"
            >
              <Play className="h-4 w-4 fill-current" />
              用这个场景开始开口陪练
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
