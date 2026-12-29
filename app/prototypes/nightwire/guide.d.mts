export type Step = "add" | "day" | "move";
export type Guide = { tried: Step[]; closed: boolean };

export const STEPS: readonly Step[];
export const NEW_GUIDE: Guide;
export function sanitizeGuide(stored: unknown): Guide;
