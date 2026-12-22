import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const local = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  plugins: [react()],
  // react-native-web animations expect the "global" that phones provide.
  define: { __DEV__: false, global: "globalThis" },
  server: { fs: { allow: [local("."), local("../src")] } },
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "react-native": local("./harness/shims/react-native.tsx"),
      "react-native-safe-area-context": local("./harness/shims/layout.tsx"),
      "expo-linear-gradient": local("./harness/shims/layout.tsx"),
      "react-native-svg": local("./harness/shims/svg.tsx"),
      "expo-local-authentication": local("./harness/shims/auth.ts"),
    },
  },
});
