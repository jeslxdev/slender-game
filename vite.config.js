import { defineConfig } from "vite";

// Em desenvolvimento, /api/rooms vai para o servidor de salas local
// (node server/rooms.mjs).
export default defineConfig({
  server: {
    proxy: {
      "/api/rooms": { target: "ws://127.0.0.1:5192", ws: true },
    },
  },
});
