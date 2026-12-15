import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig(() => {
  const base = process.env.VITE_BASE_PATH || '/';
  const isRelative = base === './';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: isRelative ? './' : '/',
          name: 'Hanyar Tsira — Guidance for a Better Life',
          short_name: 'Hanyar Tsira',
          description:
            "Islamic Da'awah media library, scholars archive, audio/video lectures, reels, and daily Adhkar.",
          theme_color: '#2563EB',
          background_color: '#F8FAFC',
          display: 'standalone',
          orientation: 'portrait-primary',
          prefer_related_applications: false,
          categories: ['education', 'lifestyle', 'social'],
          start_url: isRelative ? './' : '/',
          scope: isRelative ? './' : '/',
          shortcuts: [
            {
              name: 'Da\'awah Reels',
              short_name: 'Reels',
              url: isRelative ? './?view=reels' : '/?view=reels',
              icons: [
                {
                  src: isRelative ? './pwa-192x192.png' : '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Tasbih & Adhkar',
              short_name: 'Adhkar',
              url: isRelative ? './?view=adhkar' : '/?view=adhkar',
              icons: [
                {
                  src: isRelative ? './pwa-192x192.png' : '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Audio Library',
              short_name: 'Audios',
              url: isRelative ? './?view=audios' : '/?view=audios',
              icons: [
                {
                  src: isRelative ? './pwa-192x192.png' : '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
            {
              name: 'Video Lectures',
              short_name: 'Videos',
              url: isRelative ? './?view=videos' : '/?view=videos',
              icons: [
                {
                  src: isRelative ? './pwa-192x192.png' : '/pwa-192x192.png',
                  sizes: '192x192',
                  type: 'image/png',
                },
              ],
            },
          ],
          icons: [
            {
              src: isRelative ? './pwa-192x192.png' : '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: isRelative ? './pwa-512x512.png' : '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: isRelative ? './pwa-maskable-512x512.png' : '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          clientsClaim: true,
          skipWaiting: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['**/Screenshot_*'],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern:
                /^https:\/\/.*\.supabase\.co\/storage\/v1\/object\/public\/(scholar-images|avatars|homepage-banners|reel-thumbnails)\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'supabase-public-images',
                expiration: {
                  maxEntries: 80,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs still resolve in production builds.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (fs.existsSync(distDir)) {
            const fallbackHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Hanyar Tsira</title>
<script>
(function(){
  var loc = window.location;
  var parts = loc.pathname.split('/').filter(Boolean);
  var basePath = '/';
  if (loc.hostname.endsWith('.github.io') && parts.length > 0) {
    basePath = '/' + parts[0] + '/';
  }
  var target = loc.origin + basePath + (loc.search || '') + (loc.hash || '');
  if (loc.href !== target) {
    loc.replace(target);
  }
})();
</script>
</head>
<body>Redirecting to Hanyar Tsira...</body>
</html>`;
            fs.writeFileSync(path.resolve(distDir, '404.html'), fallbackHtml, 'utf-8');
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(rootDir, '.'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/@supabase/')) {
              return 'vendor-supabase';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
