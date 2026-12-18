import { NextRequest, NextResponse } from "next/server";
import { generateMockSttText } from "@/lib/mock-engine";
import { SessionPhase } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  try {
    const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";
    const formData = await req.formData();
    const phase = (formData.get("phase") as SessionPhase) || "WARMUP";
    const scenarioId = (formData.get("scenarioId") as string) || undefined;
    const turnIndex = Number(formData.get("turnIndex") || 0);

    if (isMock) {
      await new Promise((resolve) => setTimeout(resolve, 320));
      const text = generateMockSttText(phase, scenarioId, turnIndex);
      return NextResponse.json({ text, mock: true });
    }

    const file = formData.get("file");
    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "未收到录音文件，请重新按住或点击录音后再试。" },
        { status: 400 }
      );
    }

    const baseUrl = (
      process.env.STT_BASE_URL || "https://api.siliconflow.cn/v1"
    ).replace(/\/+$/, "");
    const apiKey = (process.env.STT_API_KEY || "").trim();
    const model = (
      process.env.STT_MODEL || "FunAudioLLM/SenseVoiceSmall"
    ).trim();

    if (!apiKey || apiKey === "your_siliconflow_api_key") {
      return NextResponse.json(
        {
          error:
            "尚未配置语音识别 API Key（STT_API_KEY），请先在 .env.local 中填写硅基流动密钥。",
        },
        { status: 500 }
      );
    }

    const upstreamForm = new FormData();
    const originalName =
      "name" in file && typeof file.name === "string" && file.name
        ? file.name
        : file.type.includes("mp4")
        ? "recording.m4a"
        : "recording.webm";

    upstreamForm.append("file", file, originalName);
    upstreamForm.append("model", model);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 22000);

    try {
      const upstreamRes = await fetch(`${baseUrl}/audio/transcriptions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: upstreamForm,
        signal: controller.signal,
      });

      if (!upstreamRes.ok) {
        const errText = await upstreamRes.text().catch(() => "");
        return NextResponse.json(
          {
            error: `语音识别接口返回错误（${upstreamRes.status}），请重试。${
              errText ? "" : ""
            }`,
          },
          { status: 502 }
        );
      }

      const data = (await upstreamRes.json()) as { text?: string };
      const recognized = (data.text || "").trim();

      if (!recognized) {
        return NextResponse.json(
          { error: "没有听清你的声音，请靠近麦克风重新说一遍，或改用打字输入。" },
          { status: 422 }
        );
      }

      return NextResponse.json({ text: recognized });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return NextResponse.json(
          { error: "语音识别超时（超过 15 秒），请检查网络后重试。" },
          { status: 504 }
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return NextResponse.json(
      { error: "语音识别处理失败，请重新录音或切换文字输入。" },
      { status: 500 }
    );
  }
}
