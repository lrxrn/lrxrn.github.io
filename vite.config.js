import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { sentryVitePlugin } from '@sentry/vite-plugin'
import { render } from './src/lib/resume.js'

// source maps are only built when they can be uploaded to Rustrak (CI), and are removed from dist afterwards
const authToken = process.env.SENTRY_AUTH_TOKEN

// puts src/data/resume.md into resume/index.html as plain HTML, so it reads without JavaScript
const resume = {
  name: 'resume',
  transformIndexHtml: html => html.replace('<!-- resume.md -->', () => render(readFileSync('src/data/resume.md', 'utf8'))),
  configureServer({ watcher, ws }) {
    watcher.on('change', file => { if (file.endsWith('resume.md')) ws.send({ type: 'full-reload' }) })
  },
}

export default defineConfig({
  plugins: [
    svelte(),
    resume,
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
    rollupOptions: { input: { main: 'index.html', notfound: '404.html', privacy: 'privacy/index.html', np: 'np/index.html', resume: 'resume/index.html' } },
  },
})
