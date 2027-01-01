import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const apiProxy = {
  "/api": {
    target: "http://127.0.0.1:4174",
    changeOrigin: true,
    rewrite: (path: string) => path.replace(/^\/api/, ""),
  },
};

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    watch: {
      ignored: ["**/.tmpdir/**", "**/*.tmp"],
    },
    proxy: apiProxy,
  },
  preview: {
    host: "127.0.0.1",
    port: 5173,
    proxy: apiProxy,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vendor-react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 30 },
            { name: "vendor-contracts", test: /node_modules[\\/]typebox[\\/]|packages[\\/]contracts[\\/]/, priority: 20 },
            { name: "vendor-icons", test: /node_modules[\\/]@phosphor-icons[\\/]/, priority: 10 },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
  },
});
