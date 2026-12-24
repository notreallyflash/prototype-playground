import { addDays } from "@/components/nightwire/dates.mjs";
import { DEFAULT_LOOK } from "@/components/nightwire/look.mjs";
import type { FontId, Look, LookNumber, Part, PartId, Shape } from "@/components/nightwire/look.mjs";
import type { Priority, Status, Task } from "@/components/nightwire/types.mjs";

export type Preset = { id: string; label: string; look: Look };

/** The shipped components with some of them changed. */
function parts(changes: Partial<Record<PartId, Partial<Part>>>): Look["parts"] {
  const all = { ...DEFAULT_LOOK.parts };
  for (const id of Object.keys(changes) as PartId[]) all[id] = { ...all[id], ...changes[id] };
  return all;
}

export const PRESETS: Preset[] = [
  { id: "sodium", label: "Sodium", look: DEFAULT_LOOK },
  {
    id: "infrared",
    label: "Infrared",
    look: {
      ...DEFAULT_LOOK, base: 340, tint: 0.9, accent: 355, accentChroma: 0.2, accentLight: 0.74, second: 300, alert: 55, glow: 0.8,
      parts: parts({
        row: { corner: 14 },
        button: { shape: "slanted", corner: 14 },
        chip: { shape: "slanted", corner: 10 },
        option: { shape: "slanted", corner: 10 },
        block: { shape: "slanted", corner: 7 },
        check: { shape: "triangle", size: 24 },
      }),
    },
  },
  {
    id: "reactor",
    label: "Reactor",
    look: {
      ...DEFAULT_LOOK, base: 170, tint: 0.7, accent: 140, accentChroma: 0.22, accentLight: 0.88, second: 205, alert: 25, grid: 1, font: "mono",
      parts: parts({
        row: { shape: "bevelled", corner: 8, size: 58 },
        button: { shape: "hexagon", corner: 14 },
        field: { shape: "bevelled", corner: 8 },
        chip: { shape: "hexagon", corner: 12 },
        option: { shape: "bevelled", corner: 8 },
        block: { shape: "hexagon", corner: 7 },
        check: { shape: "hexagon", corner: 6, size: 22 },
      }),
    },
  },
  {
    id: "ice",
    label: "Ice",
    look: {
      ...DEFAULT_LOOK, base: 245, tint: 0.6, accent: 205, accentChroma: 0.12, accentLight: 0.9, second: 290, alert: 12, glow: 0.3, grid: 0.35, font: "sans",
      parts: parts({
        row: { shape: "rounded", corner: 14, size: 70 },
        button: { shape: "round" },
        field: { shape: "round" },
        chip: { shape: "round" },
        option: { shape: "rounded", corner: 12 },
        block: { shape: "round" },
        check: { shape: "round" },
      }),
    },
  },
];

export const PART_LABELS: Record<PartId, string> = {
  row: "Task rows",
  button: "Buttons",
  field: "Text fields",
  chip: "Filters",
  option: "Options",
  check: "Checkboxes",
  block: "Week blocks",
};

export const SHAPE_LABELS: Record<Shape, string> = {
  rectangle: "Rectangle",
  rounded: "Rounded",
  round: "Round",
  cut: "Cut corner",
  bevelled: "Bevelled",
  slanted: "Slanted",
  arrow: "Arrow",
  hexagon: "Hexagon",
  triangle: "Triangle",
};

type Control = { key: LookNumber; label: string; format: (value: number) => string };

const degrees = (value: number) => `${value}°`;
const percent = (value: number) => `${Math.round(value * 100)}%`;
export const pixels = (value: number) => `${value} px`;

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
    title: "Background and priorities",
    controls: [
      { key: "base", label: "Background hue", format: degrees },
      { key: "tint", label: "Background tint", format: percent },
      { key: "second", label: "Medium priority hue", format: degrees },
      { key: "alert", label: "Overdue hue", format: degrees },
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
