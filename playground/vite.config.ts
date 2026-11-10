import { defineConfig } from '@vben/vite-config';
import { vditorAssetsPlugin } from '@vben/vite-config/vditor';

export default defineConfig(async () => {
  return {
    application: {},
    vite: {
      plugins: [vditorAssetsPlugin()],
      server: {
        proxy: {
          '/api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api/, ''),
            // mock代理目标地址
            target: 'http://localhost:5320/api',
            ws: true,
          },
        },
      },
    },
  };
});
