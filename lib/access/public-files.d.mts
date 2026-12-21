export const PUBLIC_FILES_NAME: string;
export function openRoutes(publicSlugs: string[]): string[];
export function computePublicFiles(options: { distDir: string; projectDir: string }): {
  files: string[];
  publicSlugs: string[];
  missingRoutes: string[];
};
export function writePublicFiles(options: { distDir: string; projectDir: string }): {
  files: string[];
  publicSlugs: string[];
  missingRoutes: string[];
};
