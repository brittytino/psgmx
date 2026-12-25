import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const config = [
  ...nextVitals,
  ...nextTs,
  {
    ignores: [".next/**", "coverage/**", "next-env.d.ts", "public/monaco/**"],
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/ban-ts-comment": "off",
      "@next/next/no-img-element": "off",
      "react-hooks/exhaustive-deps": "error",
      // Pages load their data in an effect and show a loading state meanwhile.
      "react-hooks/set-state-in-effect": "warn",
      "react/no-unescaped-entities": "off",
      "react-hooks/rules-of-hooks": "error"
    },
  },
];

export default config;
