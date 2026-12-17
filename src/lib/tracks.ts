import { AgeTrack, TrackConfig } from "./types";

export const TRACK_CONFIGS: Record<AgeTrack, TrackConfig> = {
  preschool: {
    id: "preschool",
    label: "启蒙幼儿",
    ageRange: "3-6 岁",
    tagline: "10 分钟超短句互动 · 慢速磨耳朵 · 多鼓励",
    totalMinutes: 10,
    warmupMinutes: 2,
    roleplayMinutes: 6,
    diagnoseMinutes: 2,
    defaultRate: 0.85,
    accentColor: "from-orange-500 via-amber-500 to-yellow-500",
    badgeClass: "bg-amber-100 text-amber-800",
    phase3Label: "趣味小星星",
  },
  primary: {
    id: "primary",
    label: "小学课标",
    ageRange: "1-6 年级",
    tagline: "15 分钟完整句开口 · 对齐新课标核心主题",
    totalMinutes: 15,
    warmupMinutes: 2,
    roleplayMinutes: 10,
    diagnoseMinutes: 3,
    defaultRate: 0.85,
    accentColor: "from-emerald-600 via-teal-600 to-cyan-600",
    badgeClass: "bg-emerald-100 text-emerald-800",
    phase3Label: "句型小升级",
  },
  junior: {
    id: "junior",
    label: "初中 / 中考",
    ageRange: "7-9 年级",
    tagline: "20 分钟中考高频话题 · 情景问答与高分表达",
    totalMinutes: 20,
    warmupMinutes: 3,
    roleplayMinutes: 12,
    diagnoseMinutes: 5,
    defaultRate: 1.0,
    accentColor: "from-blue-600 via-indigo-600 to-violet-600",
    badgeClass: "bg-blue-100 text-blue-800",
    phase3Label: "高分诊断",
  },
  adult: {
    id: "adult",
    label: "成人实战",
    ageRange: "生活 / 职场",
    tagline: "20 分钟沉浸式实战 · 15 大生活职场高频场景",
    totalMinutes: 20,
    warmupMinutes: 3,
    roleplayMinutes: 12,
    diagnoseMinutes: 5,
    defaultRate: 1.0,
    accentColor: "from-indigo-600 via-indigo-600 to-violet-600",
    badgeClass: "bg-indigo-100 text-indigo-800",
    phase3Label: "停顿诊断",
  },
};

export const TRACK_LIST: TrackConfig[] = [
  TRACK_CONFIGS.preschool,
  TRACK_CONFIGS.primary,
  TRACK_CONFIGS.junior,
  TRACK_CONFIGS.adult,
];

export function getTrackConfig(track?: string | null): TrackConfig {
  if (
    track === "preschool" ||
    track === "primary" ||
    track === "junior" ||
    track === "adult"
  ) {
    return TRACK_CONFIGS[track];
  }
  return TRACK_CONFIGS.adult;
}
