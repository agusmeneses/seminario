import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
// https://vitejs.dev/config/
export default defineConfig({
    plugins: [
        react(),
        // PWA instalable (solo en build; en dev no registra SW para no friccionar)
        VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['apple-touch-icon.png'],
            manifest: {
                name: 'PRISMA Seminario',
                short_name: 'PRISMA',
                description: 'Gestión de mantenimiento, inventario y órdenes de reparación',
                start_url: '.',
                scope: '.',
                display: 'standalone',
                orientation: 'portrait',
                background_color: '#041012',
                theme_color: '#041012',
                lang: 'es',
                icons: [
                    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
                    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
                    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
            },
            workbox: {
                // La app exige red (Supabase): la API siempre va a red, nunca a caché
                navigateFallback: 'index.html',
                runtimeCaching: [
                    {
                        urlPattern: /^https:\/\/ozzsnkwulnjnoztnqelg\.supabase\.co\/.*/i,
                        handler: 'NetworkOnly',
                    },
                ],
            },
        }),
    ],
});
