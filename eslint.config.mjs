import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  // Stockroom's server code is reached only through its "server-only" entry
  // (app/prototypes/stockroom/server/index.ts), so no client code can import it.
  {
    files: ["**/*.{ts,tsx,mjs,js}"],
    ignores: ["app/prototypes/stockroom/server/**", "**/*.test.mjs"],
    rules: {
      "no-restricted-imports": [
        "error",
        { patterns: [{ group: ["**/stockroom/server/*.mjs", "./server/*.mjs", "../server/*.mjs"], message: "Import Stockroom's server code through app/prototypes/stockroom/server (its server-only entry)." }] },
      ],
    },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    ".route-fixtures/**",
  ]),
]);

export default eslintConfig;
