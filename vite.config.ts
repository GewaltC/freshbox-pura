import os from 'node:os';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function getLanIPv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const addresses: string[] = [];
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        addresses.push(info.address);
      }
    }
  }
  return addresses;
}

function lanUrlBannerPlugin(): Plugin {
  const printBanner = (port: number) => {
    const ips = getLanIPv4Addresses();
    if (ips.length === 0) return;
    console.log('\n📱 华为 Pura 70 Pro+ 同一 Wi-Fi 下请用华为浏览器访问:');
    for (const ip of ips) {
      console.log(`   ➜  http://${ip}:${port}/`);
    }
    console.log('   提示：打开后点击浏览器菜单「添加到桌面」即可作为独立 App 使用\n');
  };

  return {
    name: 'freshbox-lan-url-banner',
    configureServer(server) {
      server.httpServer?.once('listening', () => {
        const addr = server.httpServer?.address();
        const port = typeof addr === 'object' && addr ? addr.port : 5173;
        printBanner(port);
      });
    },
    configurePreviewServer(server) {
      server.httpServer?.once('listening', () => {
        const addr = server.httpServer?.address();
        const port = typeof addr === 'object' && addr ? addr.port : 4173;
        printBanner(port);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), lanUrlBannerPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
