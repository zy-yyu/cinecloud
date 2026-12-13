import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 数据加载采用「请求完成后 setState」的写法，属于受控的 effect 内更新，
  // 这里关掉该规则，避免把每个页面都改造成额外的状态机。
  {
    rules: {
      "react-hooks/set-state-in-effect": "off",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Prisma 生成代码，不参与静态检查
    "src/generated/**",
    // 脚手架模板含占位符，不参与静态检查
    "templates/**",
  ]),
]);

export default eslintConfig;
