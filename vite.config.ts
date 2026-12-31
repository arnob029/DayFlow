import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Content Security Policy for the production build only.
// The dev server needs inline scripts/styles and a WebSocket for hot reload,
// so a static <meta> tag in index.html would break development.
// Note: a <meta> CSP cannot express frame-ancestors, report-to or sandbox;
// those (and HSTS, nosniff, Permissions-Policy) need HTTP headers from a host.
const PRODUCTION_CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'none'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ')

function productionCsp(): Plugin {
  return {
    name: 'dayflow-production-csp',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: PRODUCTION_CSP },
        injectTo: 'head-prepend',
      },
    ],
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), productionCsp()],
  server: { host: 'localhost', port: 5297, strictPort: true },
  preview: { host: 'localhost', port: 5298, strictPort: true },
  // No source maps in production. The modulepreload polyfill is disabled: it is
  // the bundle's only fetch() call and is unnecessary for a single-chunk build.
  build: { sourcemap: false, modulePreload: { polyfill: false } },
})
