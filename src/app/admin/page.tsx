"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  Flame,
  Loader2,
  MessageSquare,
  RefreshCw,
  Shield,
  Users,
} from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { getTrackConfig } from "@/lib/tracks";

interface AdminUserRow {
  id: string;
  username: string;
  display_name: string;
  role: "user" | "admin";
  daily_limit: number;
  is_active: boolean;
  preferred_track: string;
  streak_days: number;
  total_sessions: number;
  total_minutes: number;
  total_turns: number;
  today_turns: number;
  last_active_at: string | null;
  created_at: string;
}

interface OverviewPayload {
  date: string;
  summary: {
    totalUsers: number;
    todayActiveUsers: number;
    todayTotalTurns: number;
    totalMinutes: number;
    totalTurns: number;
  };
  users: AdminUserRow[];
  error?: string;
}

function formatLastActive(iso: string | null): string {
  if (!iso) return "尚未练习";
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(
    2,
    "0"
  )}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchWithTimeout("/api/admin/overview", {
        method: "GET",
      });
      const json = (await res.json()) as OverviewPayload;
      if (!res.ok) {
        setError(json.error || "无法加载后台数据。");
        return;
      }
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败，请重试。");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function patchUser(
    id: string,
    payload: { is_active?: boolean; daily_limit?: number }
  ) {
    setUpdatingId(id);
    try {
      const res = await fetchWithTimeout(`/api/admin/users/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        await loadData();
      }
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <main className="flex flex-1 flex-col bg-[#f6f7fb] px-4 pb-10 pt-4">
      {/* 顶部栏 */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => router.push("/")}
            aria-label="返回首页"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-700 shadow-2xs ring-1 ring-slate-200 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="flex items-center gap-1.5 text-base font-extrabold text-slate-900">
              <Shield className="h-4 w-4 text-indigo-600" />
              Speak20 用量后台
            </h1>
            <p className="text-[11px] text-slate-500">
              统计日期（北京时间）：{data?.date || "加载中..."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs ring-1 ring-slate-200 active:scale-95"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          刷新
        </button>
      </header>

      {loading && !data ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
        </div>
      ) : error ? (
        <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center">
          <p className="text-sm font-semibold text-rose-700">{error}</p>
          <button
            type="button"
            onClick={() => router.push("/")}
            className="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
          >
            返回首页
          </button>
        </div>
      ) : data ? (
        <>
          {/* 4 个核心数字卡片 */}
          <section className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Users className="h-3.5 w-3.5 text-indigo-600" />
                总注册人数
              </div>
              <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
                {data.summary.totalUsers}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                今日活跃人数
              </div>
              <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
                {data.summary.todayActiveUsers}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <MessageSquare className="h-3.5 w-3.5 text-violet-600" />
                今日 / 累计轮数
              </div>
              <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                {data.summary.todayTotalTurns}
                <span className="ml-1 text-xs font-medium text-slate-400">
                  / {data.summary.totalTurns}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                累计练习时长
              </div>
              <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                {data.summary.totalMinutes}
                <span className="ml-1 text-xs font-medium text-slate-400">
                  分钟
                </span>
              </p>
            </div>
          </section>

          {/* 独立用户明细与限额控制 */}
          <section className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                独立用户明细（共 {data.users.length} 人）
              </h2>
              <span className="text-[11px] text-slate-400">
                默认每人 10 轮/天
              </span>
            </div>

            <div className="space-y-2.5">
              {data.users.map((u) => {
                const isAdmin = u.role === "admin";
                const trackCfg = getTrackConfig(u.preferred_track);
                const busy = updatingId === u.id;
                const hitLimit = !isAdmin && u.today_turns >= u.daily_limit;

                return (
                  <div
                    key={u.id}
                    className={`rounded-2xl border p-3.5 shadow-2xs ${
                      u.is_active
                        ? "border-slate-200/80 bg-white"
                        : "border-rose-200 bg-rose-50/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-bold text-slate-900">
                          {u.username}
                        </span>
                        {isAdmin && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            管理员
                          </span>
                        )}
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          {trackCfg.label}
                        </span>
                        {!u.is_active && (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            已停用
                          </span>
                        )}
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          hitLimit
                            ? "bg-rose-100 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        今日 {u.today_turns} / {isAdmin ? "∞" : u.daily_limit} 轮
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span>累计 {u.total_turns} 轮</span>
                      <span>练习 {u.total_minutes} 分钟</span>
                      <span>打卡 {u.streak_days} 天</span>
                      <span>最近：{formatLastActive(u.last_active_at)}</span>
                    </div>

                    {/* 管理员快捷控费操作 */}
                    {!isAdmin && (
                      <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5">
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="text-slate-500">每日上限：</span>
                          <button
                            type="button"
                            disabled={busy || u.daily_limit <= 5}
                            onClick={() =>
                              void patchUser(u.id, {
                                daily_limit: Math.max(1, u.daily_limit - 5),
                              })
                            }
                            className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700 disabled:opacity-40"
                          >
                            -5
                          </button>
                          <span className="min-w-[24px] text-center font-mono font-bold text-slate-900">
                            {u.daily_limit}
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void patchUser(u.id, {
                                daily_limit: u.daily_limit + 5,
                              })
                            }
                            className="rounded-lg bg-slate-100 px-2 py-0.5 font-bold text-slate-700 disabled:opacity-40"
                          >
                            +5
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void patchUser(u.id, { is_active: !u.is_active })
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-bold transition active:scale-95 ${
                            u.is_active
                              ? "bg-rose-50 text-rose-600 hover:bg-rose-100"
                              : "bg-emerald-600 text-white"
                          }`}
                        >
                          {u.is_active ? "停用账号" : "恢复使用"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
