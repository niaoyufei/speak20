"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckSquare,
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
  reviewBeforeSend: boolean;
  draftText: string;
  onChangeDraft: (text: string) => void;
  onToggleReviewMode: () => void;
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

function createRecorderWithLowBitrate(
  stream: MediaStream,
  mimeType: string
): MediaRecorder {
  // 24kbps 足够清晰识别英语人声，且文件体积比默认小 4 倍，手机上传和识别更快
  try {
    return new MediaRecorder(stream, {
      mimeType,
      audioBitsPerSecond: 24000,
    });
  } catch {
    try {
      return new MediaRecorder(stream, { mimeType });
    } catch {
      return new MediaRecorder(stream);
    }
  }
}

export default function VoiceControlBar({
  disabled,
  isProcessing,
  processingLabel,
  hintWord,
  hintLoading,
  reviewBeforeSend,
  draftText,
  onChangeDraft,
  onToggleReviewMode,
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
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [volumeLevel, setVolumeLevel] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const peakVolumeRef = useRef(0);
  const mockRecordingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isMock = process.env.NEXT_PUBLIC_MOCK_MODE === "true";

  // 当识别出的草稿写入输入框时，自动展开输入框方便用户查看或修改
  useEffect(() => {
    if (draftText.trim()) {
      setShowTextInput(true);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [draftText]);

  useEffect(() => {
    return () => {
      stopTimer();
      stopVolumeMeter();
      releaseStream();
    };
  }, []);

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function stopVolumeMeter() {
    if (meterTimerRef.current) {
      clearInterval(meterTimerRef.current);
      meterTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setVolumeLevel(0);
  }

  function startVolumeMeter(stream: MediaStream) {
    stopVolumeMeter();
    peakVolumeRef.current = 0;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioCtxRef.current = ctx;

      const data = new Uint8Array(analyser.frequencyBinCount);
      meterTimerRef.current = setInterval(() => {
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const centered = (data[i] - 128) / 128;
          sum += centered * centered;
        }
        const rms = Math.sqrt(sum / data.length);
        const normalized = Math.min(1, rms * 6.5);
        if (normalized > peakVolumeRef.current) {
          peakVolumeRef.current = normalized;
        }
        setVolumeLevel(normalized);
      }, 75);
    } catch {
      // 某些老旧浏览器若不支持 Web Audio 仪表盘，静默降级不影响录音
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
    const existing = streamRef.current;
    const liveTrack = existing
      ?.getAudioTracks()
      .find((t) => t.readyState === "live" && !t.muted);

    // iOS Safari 播放 AI 语音后有时会悄悄把旧轨道置为 muted 或 inactive，这里检测到异常就自动重新拉起全新麦克风流
    if (existing && existing.active && liveTrack) {
      existing.getAudioTracks().forEach((t) => {
        t.enabled = true;
      });
      return existing;
    }

    releaseStream();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    streamRef.current = stream;
    return stream;
  }

  async function startRecording() {
    if (disabled || isProcessing || isRecording) return;
    onStopAudio();
    setMicNotice(null);
    setRecordSeconds(0);

    try {
      if (
        typeof navigator !== "undefined" &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === "function" &&
        typeof MediaRecorder !== "undefined"
      ) {
        const stream = await ensureMicStream();
        const mimeType = getSupportedMimeType();
        const recorder = createRecorderWithLowBitrate(stream, mimeType);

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
          const hadSound = peakVolumeRef.current > 0.025;
          stopTimer();
          stopVolumeMeter();
          pauseStreamTracks();

          if (audioBlob.size > 200) {
            // 如果 WebAudio 检测到整段几乎完全静音（iOS 偶发通道挂死），顺手释放旧流，下次自动重建
            if (!hadSound) {
              releaseStream();
            }
            onSendAudio(audioBlob, finalMime);
          } else if (isMock) {
            onSendAudio(new Blob(["mock-audio"], { type: finalMime }), finalMime);
          } else {
            releaseStream();
            setMicNotice("录音时间太短或未收到声音，请再说一遍。");
          }
        };

        // 使用 250ms 分片采集，避免 iOS Safari 短句丢尾音或 onstop 空数据
        recorder.start(250);
        startVolumeMeter(stream);
        setIsRecording(true);
        timerRef.current = setInterval(() => {
          setRecordSeconds((s) => s + 1);
        }, 1000);
        return;
      }
    } catch {
      releaseStream();
      if (!isMock) {
        setMicNotice("无法访问麦克风，请在浏览器允许麦克风权限或切换打字输入。");
        return;
      }
    }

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
    onUnlockAudio();
    setIsRecording(false);

    if (mockRecordingRef.current) {
      stopTimer();
      stopVolumeMeter();
      pauseStreamTracks();
      setMicNotice(null);
      onSendAudio(new Blob(["mock-audio"], { type: "audio/webm" }), "audio/webm");
      return;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      try {
        mediaRecorderRef.current.requestData();
      } catch {
        // ignore if unsupported
      }
      mediaRecorderRef.current.stop();
    } else {
      stopTimer();
      stopVolumeMeter();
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
    stopVolumeMeter();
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
    const trimmed = draftText.trim();
    if (!trimmed || disabled || isProcessing) return;
    onUnlockAudio();
    onChangeDraft("");
    onSendText(trimmed);
  }

  const mm = String(Math.floor(recordSeconds / 60)).padStart(2, "0");
  const ss = String(recordSeconds % 60).padStart(2, "0");

  // 5 根实时跳动的声波条高度
  const barMultipliers = [0.55, 0.9, 1.0, 0.85, 0.5];
  const silentWarning = isRecording && recordSeconds >= 2 && peakVolumeRef.current < 0.025;

  return (
    <div className="sticky bottom-0 z-30 border-t border-slate-200/80 bg-white/95 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur-md">
      {/* 卡壳求救 1 词提示悬浮条 */}
      {hintWord && (
        <div className="mb-2 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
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

      {silentWarning && (
        <p className="mb-1.5 text-center text-[11px] font-medium text-amber-600">
          未检测到声音波动，请靠近麦克风说话（或取消重录）
        </p>
      )}

      {micNotice && !silentWarning && (
        <p className="mb-1.5 text-center text-[11px] text-rose-500">
          {micNotice}
        </p>
      )}

      {/* 可编辑英文框（支持直接打字，或“先改字再发”模式修改刚识别出的英文） */}
      {showTextInput && (
        <div className="mb-2.5 flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={draftText}
            onChange={(e) => onChangeDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSubmitText();
            }}
            placeholder="识别出的英文可在这里修改，点右侧发送..."
            disabled={disabled || isProcessing}
            className="min-w-0 flex-1 rounded-2xl border border-indigo-200 bg-indigo-50/40 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white"
          />
          <button
            type="button"
            onClick={handleSubmitText}
            disabled={!draftText.trim() || disabled || isProcessing}
            aria-label="发送英文"
            className="flex h-10 shrink-0 items-center justify-center gap-1 rounded-2xl bg-indigo-600 px-3.5 text-xs font-bold text-white shadow-xs disabled:opacity-40 active:scale-95"
          >
            <Send className="h-3.5 w-3.5" />
            发送
          </button>
        </div>
      )}

      {/* 主操作区：卡壳求救 + 防抢话大按钮（带实时声波条） + 键盘切换 */}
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

        <button
          type="button"
          onClick={handleToggleRecord}
          disabled={disabled || isProcessing}
          className={`flex h-14 min-w-0 flex-1 items-center justify-center gap-2.5 rounded-2xl px-3.5 text-sm font-bold text-white shadow-sm transition active:scale-[0.98] disabled:opacity-60 ${
            isRecording
              ? "bg-rose-500 shadow-rose-200 hover:bg-rose-600"
              : "bg-indigo-600 shadow-indigo-200 hover:bg-indigo-700"
          }`}
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-5 w-5 shrink-0 animate-spin" />
              <span className="truncate">
                {processingLabel || "AI 教练正在思考..."}
              </span>
            </>
          ) : isRecording ? (
            <>
              {/* 实时声波条 */}
              <div className="flex h-5 items-center gap-0.5" aria-hidden="true">
                {barMultipliers.map((m, idx) => {
                  const pct = Math.max(
                    22,
                    Math.min(100, Math.round(volumeLevel * 100 * m + 18))
                  );
                  return (
                    <span
                      key={idx}
                      className="w-1 rounded-full bg-white/95 transition-all duration-75"
                      style={{ height: `${pct}%` }}
                    />
                  );
                })}
              </div>
              <Square className="h-3.5 w-3.5 shrink-0 fill-current" />
              <span className="truncate">
                {reviewBeforeSend ? "说完转文字" : "说完点此发送"} · {mm}:{ss}
              </span>
            </>
          ) : (
            <>
              <Mic className="h-5 w-5 shrink-0" />
              <span className="truncate">点一下开始说（不抢话）</span>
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

      {/* 底部极简状态栏：切换“识别后可修改再发” vs “说完直接发” */}
      <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <span className="truncate">
          {isRecording
            ? "看到声波跳动即正在收音，想词停顿不会被打断"
            : "手动控制节奏 · 绝不中途抢话"}
        </span>
        <button
          type="button"
          onClick={onToggleReviewMode}
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition ${
            reviewBeforeSend
              ? "bg-indigo-50 text-indigo-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <CheckSquare className="h-3 w-3" />
          {reviewBeforeSend ? "先改字再发" : "说完直发"}
        </button>
      </div>
    </div>
  );
}
