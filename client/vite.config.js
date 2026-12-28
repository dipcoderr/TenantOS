import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: true, // Allow wildcard subdomains like acme.lvh.me, nova.lvh.me, acme.localhost
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4000',
        changeOrigin: false, // Preserve original Host header so backend sees wildcard subdomain!
        xfwd: true,
      },
    },
  },
});
