export type Stage = "Research" | "Concept" | "In development" | "Working prototype" | "Deployed";
export declare const STAGES: readonly Stage[];
export declare const STAGE_MEANING: Readonly<Record<Stage, string>>;
export declare function isStage(value: unknown): value is Stage;
export declare function stageIndex(value: unknown): number;
