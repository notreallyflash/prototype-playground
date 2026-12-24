import { addDays } from "@/components/nightwire/dates.mjs";
import { DEFAULT_LOOK } from "@/components/nightwire/look.mjs";
import type { FontId, Look, LookNumber } from "@/components/nightwire/look.mjs";
import type { Priority, Status, Task } from "@/components/nightwire/types.mjs";

export type Preset = { id: string; label: string; look: Look };

export const PRESETS: Preset[] = [
  { id: "sodium", label: "Sodium", look: DEFAULT_LOOK },
  {
    id: "infrared",
    label: "Infrared",
    look: { ...DEFAULT_LOOK, base: 340, tint: 0.9, accent: 355, accentChroma: 0.2, accentLight: 0.74, second: 300, alert: 55, cut: 14, glow: 0.8 },
  },
  {
    id: "reactor",
    label: "Reactor",
    look: { ...DEFAULT_LOOK, base: 170, tint: 0.7, accent: 140, accentChroma: 0.22, accentLight: 0.88, second: 205, alert: 25, cut: 6, row: 50, grid: 1, font: "mono" },
  },
  {
    id: "ice",
    label: "Ice",
    look: { ...DEFAULT_LOOK, base: 245, tint: 0.6, accent: 205, accentChroma: 0.12, accentLight: 0.9, second: 290, alert: 12, cut: 0, radius: 8, row: 62, glow: 0.3, grid: 0.35, font: "sans" },
  },
];

type Control = { key: LookNumber; label: string; format: (value: number) => string };

const degrees = (value: number) => `${value}°`;
const percent = (value: number) => `${Math.round(value * 100)}%`;
const pixels = (value: number) => `${value} px`;

export const GROUPS: { title: string; controls: Control[] }[] = [
  {
    title: "Accent",
    controls: [
      { key: "accent", label: "Hue", format: degrees },
      { key: "accentChroma", label: "Strength", format: (value) => value.toFixed(3) },
      { key: "accentLight", label: "Lightness", format: percent },
      { key: "glow", label: "Glow in dark mode", format: percent },
    ],
  },
  {
    title: "Other colours",
    controls: [
      { key: "base", label: "Background hue", format: degrees },
      { key: "tint", label: "Background tint", format: percent },
      { key: "second", label: "Medium priority hue", format: degrees },
      { key: "alert", label: "Overdue hue", format: degrees },
    ],
  },
  {
    title: "Shape",
    controls: [
      { key: "cut", label: "Cut corner", format: pixels },
      { key: "radius", label: "Rounding", format: pixels },
      { key: "row", label: "Row height", format: pixels },
      { key: "grid", label: "Wire grid", format: percent },
    ],
  },
];

export const FONT_LABELS: Record<FontId, string> = { chakra: "Chakra", sans: "Instrument", mono: "JetBrains" };

type Sample = [title: string, project: string, priority: Priority, dueIn: number, status: Status];
const SAMPLES: Sample[] = [
  ["Rotate the staging API keys", "security", "high", -2, "todo"],
  ["Trace the packet loss on the Osaka relay", "infra", "high", 0, "doing"],
  ["Cut the cold start below 400 ms", "infra", "medium", 1, "todo"],
  ["Review access for people who left", "security", "low", 3, "todo"],
  ["Patch the VPN gateway", "security", "high", 3, "done"],
];

/** Preview tasks, dated from today. They are never saved and never touch Nightwire's own. */
export const previewTasks = (today: string): Task[] =>
  SAMPLES.map(([title, project, priority, dueIn, status], index) => ({
    id: `preview-${index}`,
    title,
    notes: "",
    project,
    priority,
    due: addDays(today, dueIn),
    status,
    createdAt: "",
  }));
