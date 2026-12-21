export type PublicRoutesPlan = {
  /** Every public prototype, sorted. */
  slugs: string[];
  /** Routes to create or replace. */
  write: string[];
  /** Generated routes whose prototype is gone or no longer public. */
  remove: string[];
  errors: string[];
};

export declare const GENERATED_MARKER: string;
export declare function publicRoutesDir(root: string): string;
export declare function routeSource(slug: string): string;
export declare function planPublicRoutes(root: string): PublicRoutesPlan;
export declare function generatePublicRoutes(root: string): PublicRoutesPlan;
export declare function assertPublicRoutesCurrent(root: string): string[];
