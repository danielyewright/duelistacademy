import {defineConfig} from 'vite';

export default defineConfig({
  server: {
    proxy: {
      '/api': {
        target: process.env.DUELIST_API_URL || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  test: {include: ['tests/**/*.test.{js,jsx}']},
});
