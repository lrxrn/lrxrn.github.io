import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { sentryVitePlugin } from '@sentry/vite-plugin'

// source maps are only built when they can be uploaded to Rustrak (CI), and are removed from dist afterwards
const authToken = process.env.SENTRY_AUTH_TOKEN

export default defineConfig({
  plugins: [
    svelte(),
    authToken && sentryVitePlugin({
      url: 'https://debug.lrxrn.dev',
      org: 'lrxrn', // ignored by Rustrak, but required
      project: '6',
      authToken,
      telemetry: false,
      sourcemaps: { filesToDeleteAfterUpload: 'dist/**/*.map' },
    }),
  ],
  base: '/',
  build: {
    sourcemap: authToken ? 'hidden' : false,
    // 404.html is served by GitHub Pages for any unknown path
    rollupOptions: { input: { main: 'index.html', notfound: '404.html', privacy: 'privacy/index.html', np: 'np/index.html' } },
  },
})
