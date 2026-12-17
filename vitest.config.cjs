// A CommonJS config avoids Vite's temporary ESM bundle in linked node_modules.
// Keep the simulator opt-in; default tests never run the 432-battle sweep.
module.exports = { test: { include: ["src/**/*.test.ts"], setupFiles: ["./src/testSetup.ts"] } };
