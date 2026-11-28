// @ts-check
import eslint from "@eslint/js";
import tseslint from "typescript-eslint";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import jest from "eslint-plugin-jest";

export default tseslint.config(
  { ignores: ["node_modules/", "dist/", "coverage/", "data/", "tmp/"] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    rules: {
      // Unused variables are errors unless they start with "_"
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // Plain CommonJS config files (e.g. jest.config.js)
    files: ["**/*.js"],
    languageOptions: {
      sourceType: "commonjs",
      globals: { module: "readonly", require: "readonly" },
    },
  },
  {
    files: ["tests/**/*.ts"],
    ...jest.configs["flat/recommended"],
  },
  // Must be last: runs Prettier as a lint rule and turns off conflicting rules
  prettierRecommended,
);
