import { defineConfig } from "vitest/config";
export default defineConfig({ test: { include: ["src/engine/sim/**/*.sim.ts"], testTimeout: 14400000, fileParallelism: false } });
