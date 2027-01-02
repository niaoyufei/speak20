import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth-server";
import { isSupabaseConfigured } from "@/lib/supabase-server";

export const runtime = "nodejs";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ accountsEnabled: false, user: null });
  }
  const user = await getCurrentUser();
  return NextResponse.json({ accountsEnabled: true, user });
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
