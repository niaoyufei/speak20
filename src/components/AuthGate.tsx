"use client";

import { FormEvent, useState } from "react";
import { KeyRound, Loader2, Sparkles } from "lucide-react";
import { fetchWithTimeout } from "@/lib/fetch-utils";
import { saveAuthState } from "@/lib/storage";

interface AuthGateProps {
  onVerified: () => void;
}

export default function AuthGate({ onVerified }: AuthGateProps) {
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = code.trim();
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
      onVerified();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "验证失败，请检查网络后重试。"
      );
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
              每天 20 分钟 · 小圈子 AI 英语口语私教
            </p>
          </div>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-slate-600">
          无需注册账号，输入朋友分享的专属暗号即可开启练习，所有记录自动保存在你自己的手机浏览器里。
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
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
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="输入暗号..."
                autoComplete="off"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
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
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-semibold text-white shadow-sm transition active:scale-[0.99] hover:bg-indigo-700 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                正在核对暗号...
              </>
            ) : (
              "验证暗号并进入"
            )}
          </button>
        </form>

        {isMock && (
          <div className="mt-4 flex items-center justify-between rounded-xl bg-indigo-50/80 px-3.5 py-2.5 text-xs text-indigo-700">
            <span>演示模式默认暗号：</span>
            <button
              type="button"
              onClick={() => setCode("speak20")}
              className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-indigo-700 shadow-xs ring-1 ring-indigo-200 active:scale-95"
            >
              speak20（点此填入）
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
