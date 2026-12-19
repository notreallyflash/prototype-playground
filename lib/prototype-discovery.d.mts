import type { PrototypeMetadata } from "./metadata.mjs";

export type Theme = "light" | "dark";

export declare const THEMES: readonly Theme[];
export declare function prototypesDir(root: string): string;
export declare function thumbnailsDir(root: string): string;
export declare function thumbnailFileName(slug: string, theme: Theme): string;
export declare function discoverPrototypes(root: string): {
  prototypes: { slug: string; metadata: PrototypeMetadata }[];
  errors: string[];
};
