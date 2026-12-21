export const PUBLIC_FILES_NAME: string;
export function readPublicFiles(distDir: string): { files: Set<string>; publicSlugs: Set<string> };
