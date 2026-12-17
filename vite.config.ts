import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative URLs keep workers and assets under the repository's Pages path.
export default defineConfig({ base: "./", plugins: [react()] });
