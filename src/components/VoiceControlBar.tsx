"use client";

import { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Lightbulb,
  Loader2,
  Mic,
  Send,
  Square,
  X,
} from "lucide-react";

interface VoiceControlBarProps {
  disabled: boolean;
  isProcessing: boolean;
  processingLabel?: string;
  hintWord: string | null;
  hintLoading: boolean;
  onRequestHint: () => void;
  onClearHint: () => void;
  onUnlockAudio: () => void;
  onStopAudio: () => void;
  onSendAudio: (blob: Blob, mimeType: string) => void;
  onSendText: (text: string) => void;
}

function getSupportedMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") {
    return "audio/webm";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/aac",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) {
      return type;
    }
  }
  return "audio/webm";
}

export default function VoiceControlBar({
  disabled,
  isProcessing,
  processingLabel,
  hintWord,
  hintLoading,
  onRequestHint,
  onClearHint,
  onUnlockAudio,
  onStopAudio,
  onSendAudio,
  onSendText,
}: VoiceControlBarProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textValue, setTextValue] = useState("");
  const [micNotice, setMicNotice] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mockRecordingRef = useRef(false);

  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

  useEffect(() => {
    return () => {
      stopTimer();
      releaseStream();
    };
  }, []);

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function pauseStreamTracks() {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = false;
      });
    }
    mediaRecorderRef.current = null;
    mockRecordingRef.current = false;
  }

  function releaseStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    mediaRecorderRef.current = null;
    mockRecordingRef.current = false;
  }

  async function ensureMicStream(): Promise<MediaStream> {
    if (
      streamRef.current &&
      streamRef.current.getAudioTracks().some((t) => t.readyState === "live")
    ) {
      streamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      return streamRef.current;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    return stream;
  }

  async function startRecording() {
    if (disabled || isProcessing || isRecording) return;
    // 用户开始说话时，立刻停止任何正在播放的 AI 语音，绝不和用户抢麦
    onStopAudio();
    setMicNotice(null);
    setRecordSeconds(0);

    // 优先使用真实 MediaRecorder（复用同一 MediaStream，整场练习只授权一次麦克风）
    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function" &&
        typeof MediaRecorder !== "undefined"
      ) {
        const stream = await ensureMicStream();
        const mimeType = getSupportedMimeType();
        const recorder = new MediaRecorder(stream, { mimeType });

        chunksRef.current = [];
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onstop = () => {
          const finalMime = recorder.mimeType || mimeType;
          const audioBlob = new Blob(chunksRef.current, { type: finalMime });
          stopTimer();
          pauseStreamTracks();
          if (audioBlob.size > 0) {
            onSendAudio(audioBlob, finalMime);
          } else if (isMock) {
            onSendAudio(new Blob(["mock-audio"], { type: finalMime }), finalMime);
          }
        };

        recorder.start();
        setIsRecording(true);
        timerRef.current = setInterval(() => {
          setRecordSeconds((s) => s + 1);
        }, 1000);
        return;
      }
    } catch {
      if (!isMock) {
        setMicNotice("无法访问麦克风，请在浏览器允许麦克风权限或切换文字输入。");
        return;
      }
    }

    // 演示模式下无麦克风权限时，平滑进入模拟录音（方便纯浏览器/静音测试）
    if (isMock) {
      mockRecordingRef.current = true;
      setIsRecording(true);
      setMicNotice("演示模式：已启用模拟录音，说完再点一次即可发送");
      timerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    }
  }

  function stopAndSendRecording() {
    if (!isRecording) return;
    // 在用户点击“发送”的同步手势内解锁手机浏览器音频通道，确保 AI 回复到达后可直接自动播放
    onUnlockAudio();
    setIsRecording(false);

    if (mockRecordingRef.current) {
      stopTimer();
      pauseStreamTracks();
      setMicNotice(null);
      onSendAudio(new Blob(["mock-audio"], { type: "audio/webm" }), "audio/webm");
      return;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    } else {
      stopTimer();
      pauseStreamTracks();
    }
  }

  function cancelRecording() {
    if (!isRecording) return;
    setIsRecording(false);
    setMicNotice(null);
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.onstop = null;
      if (mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    }
    stopTimer();
    pauseStreamTracks();
  }

  function handleToggleRecord() {
    if (isRecording) {
      stopAndSendRecording();
    } else {
      void startRecording();
    }
  }

  function handleSubmitText() {
    const trimmed = textValue.trim();
    if (!trimmed || disabled || isProcessing) return;
    onUnlockAudio();
    setTextValue("");
    onSendText(trimmed);
  }

  const mm = String(Math.floor(recordSeconds / 60)).padStart(2, "0");
  const ss = String(recordSeconds % 60).padStart(2, "0");

  return (
    <div className="sticky bottom-0 z-30 border-t border-slate-200/80 bg-white/95 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      {/* 卡壳求救 1 词提示悬浮条（不推进对话） */}
      {hintWord && (
        <div className="mb-2.5 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 shrink-0 text-amber-500" />
            <span>
              卡壳关键词提示：
              <strong className="ml-1 rounded-md bg-white px-2 py-0.5 font-mono text-sm text-indigo-700 ring-1 ring-amber-200">
                {hintWord}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClearHint}
            aria-label="关闭提示"
            className="rounded-full p-1 text-amber-600 hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {micNotice && (
        <p className="mb-2 text-center text-[11px] text-slate-500">
          {micNotice}
        </p>
      )}

      {/* 可选文字输入框（安静环境或快速测试） */}
      {showTextInput && (
        <div className="mb-2.5 flex items-center gap-2">
          <input
            type="text"
            value={textValue}
            onChange={(e) => setTextValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmitText();
            }}
            placeholder="输入英文回复（回车发送）..."
            disabled={disabled || isProcessing}
            className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 focus:bg-white"
          />
          <button
            type="button"
            onClick={handleSubmitText}
            disabled={!textValue.trim() || disabled || isProcessing}
            aria-label="发送文字"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* 主操作区：卡壳求救 + 防抢话大按钮 + 键盘切换 */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={onRequestHint}
          disabled={disabled || isProcessing || hintLoading}
          className="flex h-12 shrink-0 flex-col items-center justify-center rounded-2xl border border-amber-200 bg-amber-50/90 px-3 text-amber-800 transition active:scale-95 disabled:opacity-50"
        >
          {hintLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Lightbulb className="h-4 w-4 text-amber-500" />
          )}
          <span className="mt-0.5 text-[10px] font-semibold leading-none">
            卡壳求救
          </span>
        </button>

        {/* 防抢话大录音按钮（手动点击开始/手动点击发送，绝不自动截断） */}
        <button
          type="button"
          onClick={handleToggleRecord}
          disabled={disabled || isProcessing}
          className={`flex h-14 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-2xl px-4 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60 ${
            isRecording
              ? "bg-rose-500 shadow-rose-200 hover:bg-rose-600"
              : "bg-indigo-600 shadow-indigo-200 hover:bg-indigo-700"
          }`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>{processingLabel || "AI 教练正在思考..."}</span>
            </>
          ) : isRecording ? (
            <>
              <Square className="h-4 w-4 fill-current" />
              <span>说完点此发送 · {mm}:{ss}</span>
            </>
          ) : (
            <>
              <Mic className="h-5 w-5" />
              <span>点一下开始说（不抢话）</span>
            </>
          )}
        </button>

        {isRecording ? (
          <button
            type="button"
            onClick={cancelRecording}
            aria-label="取消录音"
            className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-600 active:scale-95"
          >
            <X className="h-4 w-4" />
            <span className="mt-0.5 text-[10px] font-medium leading-none">
              取消
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowTextInput((prev) => !prev)}
            aria-label="切换文字输入"
            className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border transition active:scale-95 ${
              showTextInput
                ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            }`}
          >
            <Keyboard className="h-4 w-4" />
            <span className="mt-0.5 text-[10px] font-medium leading-none">
              打字
            </span>
          </button>
        )}
      </div>

      <p className="mt-2 text-center text-[10px] text-slate-400">
        {isRecording
          ? "停顿想词再久也不会打断你，说完手动点击红色按钮发送"
          : "手动控制说话节奏 · AI 绝不中途抢话"}
      </p>
    </div>
  );
}
