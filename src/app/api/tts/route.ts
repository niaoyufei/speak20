import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const runtime = "nodejs";
export const maxDuration = 30;

const ALLOWED_VOICES = new Set([
  "en-US-JennyNeural",
  "en-US-GuyNeural",
  "en-GB-SoniaNeural",
]);

const audioCache = new Map<string, Buffer>();
const MAX_CACHE_ENTRIES = 60;

function mapRateToSsml(rate?: number): string {
  if (typeof rate === "number" && rate <= 0.9) return "-15%";
  if (typeof rate === "number" && rate >= 1.1) return "+10%";
  return "+0%";
}

async function synthesizeEdgeAudio(
  text: string,
  voice: string,
  rate: string
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 12000,
    synthesisTimeoutMs: 15000,
  });

  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text, { rate });

    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error("TTS stream timeout"));
      }, 15000);

      audioStream.on("data", (chunk: Buffer | Uint8Array) => {
        chunks.push(Buffer.from(chunk));
      });
      audioStream.on("end", () => {
        clearTimeout(timeout);
        resolve();
      });
      audioStream.on("error", (err: Error) => {
        clearTimeout(timeout);
        reject(err);
      });
    });

    const merged = Buffer.concat(chunks);
    if (merged.length === 0) {
      throw new Error("Empty audio buffer");
    }
    return merged;
  } finally {
    try {
      tts.close();
    } catch {
      // ignore close errors
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      text?: string;
      voice?: string;
      rate?: number;
    };
    const text = (body?.text || "").trim().slice(0, 600);

    if (!text) {
      return NextResponse.json(
        { fallback: true, error: "缺少要朗读的英文内容。" },
        { status: 400 }
      );
    }

    const defaultVoice = process.env.TTS_DEFAULT_VOICE || "en-US-JennyNeural";
    const requestedVoice =
      body.voice && ALLOWED_VOICES.has(body.voice) ? body.voice : defaultVoice;
    const ssmlRate = mapRateToSsml(body.rate);
    const cacheKey = `${requestedVoice}|${ssmlRate}|${text}`;

    const cached = audioCache.get(cacheKey);
    if (cached) {
      return new NextResponse(new Uint8Array(cached), {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
        },
      });
    }

    const audioBuffer = await synthesizeEdgeAudio(text, requestedVoice, ssmlRate);
    if (audioCache.size >= MAX_CACHE_ENTRIES) {
      const firstKey = audioCache.keys().next().value;
      if (firstKey) audioCache.delete(firstKey);
    }
    audioCache.set(cacheKey, audioBuffer);

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[/api/tts] fallback:", err);
    // 任何网络超时或 Edge TTS 异常，优雅返回 fallback 标记，让前端自动降级 window.speechSynthesis
    return NextResponse.json(
      { fallback: true, error: "微软真人语音暂时繁忙，已自动切换系统朗读。" },
      { status: 200 }
    );
  }
}
