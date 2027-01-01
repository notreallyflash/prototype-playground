import type { Stage } from "./lifecycle.mjs";

export declare const RECORD_FILE: string;
export declare const RECORD_SECTIONS: readonly string[];
export declare function recordSection(source: string, title: string): string | null;
export declare function recordStage(source: string): Stage | null;
export declare function recordProblems(source: string): string[];
