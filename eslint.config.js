import tseslintParser from "@typescript-eslint/parser";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypescript from "eslint-config-next/typescript";
import noRelativeImportPaths from "eslint-plugin-no-relative-import-paths";

export default [
  ...nextCoreWebVitals,
  ...nextTypescript,
  {
    // The files eslint-config-next registers its plugins for
    files: ["**/*.{js,jsx,mjs,ts,tsx,mts,cts}"],
    languageOptions: {
      parser: tseslintParser,
      parserOptions: {
        // Typed rules use TypeScript 7 (@typescript/native) instead of 6
        projectService: { EXPERIMENTAL_backend: "tsgo" },
      },
    },
    settings: {
      react: {
        version: "detect",
      },
      "import/parsers": {
        "@typescript-eslint/parser": [".ts", ".tsx"],
      },
    },
    // eslint-config-next registers react, react-hooks, import, jsx-a11y and
    // @next/next, and patches react and import to run on ESLint 10
    plugins: {
      "no-relative-import-paths": noRelativeImportPaths,
    },
    rules: {
      "react/react-in-jsx-scope": "off",
      "react/no-unescaped-entities": "off",
      "react/prop-types": "off",
      "react/display-name": "off",
      "react/no-unknown-property": "off",

      "@typescript-eslint/array-type": "off",
      "@typescript-eslint/consistent-type-definitions": "off",

      "@typescript-eslint/consistent-type-imports": [
        "warn",
        {
          prefer: "type-imports",
          fixStyle: "inline-type-imports",
        },
      ],
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-misused-promises": [
        "error",
        {
          checksVoidReturn: { attributes: false },
        },
      ],
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "import/no-anonymous-default-export": "off",
      "import/no-unresolved": "off",
      "import/order": [
        "warn",
        {
          "newlines-between": "always",
          alphabetize: {
            order: "asc",
            caseInsensitive: true,
          },
        },
      ],
      "import/no-relative-packages": "warn",
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["../*"],
              message: "Usage of relative parent imports is not allowed.",
            },
          ],
        },
      ],
      "no-relative-import-paths/no-relative-import-paths": [
        "warn",
        {
          prefix: "@",
          rootDir: "src",
        },
      ],

      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    // Code that can end up in the browser
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/server/**", "src/pages/api/**", "src/**/*.test.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "@/generated/prisma/client",
              message:
                "Its values bundle Prisma into the page. Import enums from @/lib/enums; types are fine.",
              allowTypeImports: true,
            },
            {
              name: "next/link",
              message:
                "Use @/components/link: next/link prefetches every link in view, and each prefetch counts against Vercel's CDN request quota.",
            },
          ],
        },
      ],
    },
  },
  {
    ignores: [
      "node_modules/**",
      "src/generated/**",
      // Other Claude Code worktrees, each a full checkout CI never lints
      ".claude/worktrees/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "src/components/ui/**/*",
    ],
  },
];
