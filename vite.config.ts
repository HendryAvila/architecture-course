import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'vendor-three-core';
          if (id.includes('node_modules/@react-three/')) return 'vendor-r3f';
          if (id.includes('node_modules/katex/')) return 'vendor-katex';
        },
      },
    },
  },
});
