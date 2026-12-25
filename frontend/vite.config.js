import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { validateApiBaseUrl } from './src/services/validateApiBaseUrl.js';

export default defineConfig(({ mode }) => {
  const environment = loadEnv(mode, '.', 'VITE_');
  if (mode === 'production') {
    validateApiBaseUrl(environment.VITE_API_BASE_URL);
  }

  return {
    plugins: [react()],
  };
});
