import eslintPluginNext from "@next/eslint-plugin-next";
import tseslint from "typescript-eslint";
import globals from "globals";
export default tseslint.config(
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "app/generated/prisma/**",
      "prisma/dev.db",
      "prisma/dev.db-journal",
      "prisma/migrations/**"
    ],
  },
  {
    extends: [
      eslintPluginNext.configs["core-web-vitals"],
      ...tseslint.configs.recommended,
      ...tseslint.configs.stylistic,
    ],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    rules: {
      // 필요 시 규칙 완화/추가 가능
    },
  }
);
