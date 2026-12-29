import type { Room } from "./types";
import type { IconName } from "./icons";

const AMENITY_LABELS: Record<string, string> = {
  display: "Display",
  video_conferencing: "Video conferencing",
  whiteboard: "Whiteboard",
  speakerphone: "Speakerphone",
  wheelchair_access: "Wheelchair accessible",
};

const AMENITY_ICONS: Record<string, IconName> = {
  display: "amenity-display",
  video_conferencing: "amenity-video",
  whiteboard: "amenity-whiteboard",
  speakerphone: "amenity-speaker",
  wheelchair_access: "amenity-access",
};

export function amenityIcon(code: string): IconName {
  return AMENITY_ICONS[code] ?? "check";
}

export function amenityLabel(code: string): string {
  return AMENITY_LABELS[code] ?? code;
}

/** 'Up to 10 people' */
export function capacityText(room: Pick<Room, "capacity">): string {
  return `Up to ${peopleLabel(room.capacity)}`;
}

/** '8 people', '1 person' */
export function peopleLabel(count: number): string {
  return `${count} ${count === 1 ? "person" : "people"}`;
}
