import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    // 只跑本项目源码里的测试；.claude/skills 链接进来的技能库自带别的项目的测试
    include: ["src/**/*.test.ts"],
    setupFiles: ["./src/testSetup.ts"],
  },
});
