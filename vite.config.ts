import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { vietmapPreview } from './server/vietmap-preview.mjs';

export default defineConfig(({ mode }) => {
  const { VIETMAP_SERVICES_KEY } = loadEnv(mode, process.cwd(), 'VIETMAP_');
  return { plugins: [react(), vietmapPreview(VIETMAP_SERVICES_KEY?.trim())] };
});
