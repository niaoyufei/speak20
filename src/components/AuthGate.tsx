"use client";

import { FormEvent, useState } from "react";
import { KeyRound, Loader2, Lock, Sparkles, User } from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { getLibraryChunks, saveAuthState } from "@/lib/storage";
import { AccountUser } from "@/lib/types";

interface AuthGateProps {
  accountsEnabled: boolean;
  onVerified: (user?: AccountUser | null) => void;
}

export default function AuthGate({
  accountsEnabled,
  onVerified,
}: AuthGateProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

  async function syncLocalLibraryUp() {
    try {
      const localItems = getLibraryChunks();
      if (localItems.length > 0) {
        await fetchWithTimeout(
          "/api/library/sync",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: localItems }),
          },
          8000
        );
      }
    } catch {
      // ignore non-blocking sync failure
    }
  }

  async function handleAccountSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanUser = username.trim();
    const cleanPass = password.trim();

    if (!cleanUser || !cleanPass) {
      setError("请填写用户名和密码。");
      return;
    }

    if (mode === "register" && !inviteCode.trim()) {
      setError("新用户注册需要填写朋友邀请暗号。");
      return;
    }

    setLoading(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const payload =
        mode === "register"
          ? {
              username: cleanUser,
              displayName: cleanUser,
              password: cleanPass,
              inviteCode: inviteCode.trim(),
            }
          : { username: cleanUser, password: cleanPass };

      const res = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        user?: AccountUser;
        error?: string;
      };

      if (!res.ok || !data.user) {
        setError(data.error || "操作失败，请检查信息后重试。");
        return;
      }

      // 同步本地旧句库并兼容本地标记
      saveAuthState({ verified: true, code: cleanUser });
      void syncLocalLibraryUp();
      onVerified(data.user);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "网络异常，请稍后重试。"
      );
    } finally {
      setLoading(false);
    }
  }

  async function handlePasscodeOnlySubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = inviteCode.trim();
    if (!trimmed) {
      setError("请输入朋友暗号后再进入。");
      return;
    }
    setLoading(true);
    try {
      const res = await fetchWithTimeout("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: trimmed }),
      });
      const data = (await res.json()) as { verified?: boolean; error?: string };
      if (!res.ok || !data.verified) {
        setError(data.error || "暗号不正确，请再检查一下。");
        return;
      }
      saveAuthState({ verified: true, code: trimmed });
      onVerified(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "验证失败，请重试。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex flex-1 flex-col justify-center px-5 py-10">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Speak20
            </h1>
            <p className="text-xs text-slate-500">
              全龄 AI 英语口语私教 · 个人账号独立记录
            </p>
          </div>
        </div>

        {accountsEnabled ? (
          <>
            {/* 登录 / 注册切换 */}
            <div className="mb-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-xl py-2 transition ${
                  mode === "login"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-500"
                }`}
              >
                已有账号登录
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-xl py-2 transition ${
                  mode === "register"
                    ? "bg-white text-indigo-700 shadow-2xs"
                    : "text-slate-500"
                }`}
              >
                新用户注册
              </button>
            </div>

            <form onSubmit={handleAccountSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  用户名（英文、数字或中文昵称）
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="例如：niaoyufei 或 小明"
                    autoComplete="username"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  密码（至少 4 位）
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="输入密码..."
                    autoComplete={
                      mode === "register" ? "new-password" : "current-password"
                    }
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white"
                  />
                </div>
              </div>

              {mode === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    朋友邀请暗号
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      placeholder="输入管理员给你的邀请暗号..."
                      autoComplete="off"
                      className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-sm transition active:scale-[0.99] hover:bg-indigo-700 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === "register" ? "正在创建账号..." : "正在登录..."}
                  </>
                ) : mode === "register" ? (
                  "注册并进入练习"
                ) : (
                  "登录并进入"
                )}
              </button>
            </form>

            <p className="mt-4 text-center text-[11px] text-slate-400">
              {mode === "login"
                ? "首次使用请先切到「新用户注册」，每人独立记录进度与额度"
                : "每位新朋友默认每天享有 10 轮免费 AI 对话额度"}
            </p>
          </>
        ) : (
          <form onSubmit={handlePasscodeOnlySubmit} className="space-y-3.5">
            <div>
              <label
                htmlFor="access-code"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                朋友暗号
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="access-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="输入暗号..."
                  autoComplete="off"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white"
                />
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-sm"
            >
              {loading ? "正在核对..." : "验证暗号并进入"}
            </button>

            {isMock && (
              <div className="flex items-center justify-between rounded-xl bg-indigo-50/80 px-3.5 py-2 text-xs text-indigo-700">
                <span>演示默认暗号：</span>
                <button
                  type="button"
                  onClick={() => setInviteCode("speak20")}
                  className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-indigo-700"
                >
                  speak20
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </main>
  );
}
