export type Register = {
  next: number;
  entries: Record<string, number>;
  retired: Record<string, number>;
};

export declare const REGISTER_FILE: string;
export declare function registerPath(root: string): string;
export declare function parseRegister(text: string): { register: Register | null; errors: string[] };
export declare function checkAgainstPrototypes(register: Register, slugs: string[]): string[];
export declare function compareRegisters(before: Register, after: Register): string[];
export declare function formatEntry(number: number): string;
export declare function assignNumber(register: Register, slug: string): Register;
export declare function retireNumber(register: Register, slug: string): Register;
export declare function renameEntry(register: Register, from: string, to: string): Register;
export declare function serializeRegister(register: Register): string;
export declare function readRegister(root: string): Register;
