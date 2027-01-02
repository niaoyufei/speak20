import crypto from "crypto";
import { cookies } from "next/headers";
import { getSupabaseAdmin, isSupabaseConfigured } from "./supabase-server";

export const SESSION_COOKIE_NAME = "speak20_session";
const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days

export interface Speak20UserProfile {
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
  last_active_at: string | null;
  created_at: string;
  today_turns: number;
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_SESSION_SECRET ||
    `${process.env.APP_ACCESS_CODE || "speak20"}:${process.env.SUPABASE_SERVICE_ROLE_KEY || "local-dev-secret"}`
  );
}

export function getBeijingDateString(): string {
  const now = new Date();
  const utcMs = now.getTime() + now.getTimezoneOffset() * 60000;
  const bj = new Date(utcMs + 8 * 3600000);
  const y = bj.getFullYear();
  const m = String(bj.getMonth() + 1).padStart(2, "0");
  const d = String(bj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp })).toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { uid?: string; exp?: number };
    if (!parsed.uid || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.uid;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getCurrentUser(): Promise<Speak20UserProfile | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const uid = verifySessionToken(token);
    if (!uid) return null;

    const supabase = getSupabaseAdmin();
    const { data: user, error } = await supabase
      .from("speak20_users")
      .select(
        "id, username, display_name, role, daily_limit, is_active, preferred_track, streak_days, total_sessions, total_minutes, total_turns, last_active_at, created_at"
      )
      .eq("id", uid)
      .maybeSingle();

    if (error || !user) return null;

    const today = getBeijingDateString();
    const { data: usage } = await supabase
      .from("speak20_daily_usage")
      .select("turns_used")
      .eq("user_id", uid)
      .eq("usage_date", today)
      .maybeSingle();

    return {
      ...(user as Omit<Speak20UserProfile, "today_turns">),
      today_turns: usage?.turns_used ?? 0,
    };
  } catch {
    return null;
  }
}

export async function checkAndIncrementDailyTurn(
  user: Speak20UserProfile
): Promise<{
  allowed: boolean;
  todayTurns: number;
  dailyLimit: number;
  reason?: string;
}> {
  if (!user.is_active) {
    return {
      allowed: false,
      todayTurns: user.today_turns,
      dailyLimit: user.daily_limit,
      reason: "你的账号已被管理员暂停使用，请联系管理员恢复。",
    };
  }

  const isAdmin = user.role === "admin";
  if (!isAdmin && user.today_turns >= user.daily_limit) {
    return {
      allowed: false,
      todayTurns: user.today_turns,
      dailyLimit: user.daily_limit,
      reason: `今日已用完 ${user.daily_limit} 轮对话额度，明天 0 点自动恢复（如需提额可联系管理员）。`,
    };
  }

  const supabase = getSupabaseAdmin();
  const today = getBeijingDateString();
  const nextTurns = user.today_turns + 1;

  await supabase.from("speak20_daily_usage").upsert(
    {
      user_id: user.id,
      usage_date: today,
      turns_used: nextTurns,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,usage_date" }
  );

  await supabase
    .from("speak20_users")
    .update({
      total_turns: (user.total_turns || 0) + 1,
      last_active_at: new Date().toISOString(),
    })
    .eq("id", user.id);

  return {
    allowed: true,
    todayTurns: nextTurns,
    dailyLimit: user.daily_limit,
  };
}
