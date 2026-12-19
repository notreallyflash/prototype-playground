export type PrototypeMetadata = {
  title: string;
  description: string;
  tags: string[];
  /** YYYY-MM-DD */
  createdAt: string;
  /** Full ISO timestamp. Bump on every change to the prototype. */
  updatedAt: string;
  hidden: boolean;
  public: boolean;
};

export declare const METADATA_KEYS: readonly (keyof PrototypeMetadata)[];
export declare function validateMetadata(data: unknown): string[];
