import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve('src/shared') }
// Só no `npm run dev`: a recarga automática precisa de estilos e scripts embutidos. O aplicativo pronto mantém a trava completa.
const devCsp = {
  name: 'csp-dev', apply: 'serve' as const,
  transformIndexHtml: (html: string) => html.replace("script-src 'self'; style-src 'self'", "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:*")
}
// Tudo vai embutido no pacote: o aplicativo pronto não precisa de node_modules
export default defineConfig({
  main: { resolve: { alias } },
  preload: { resolve: { alias } },
  // Fontes sempre em arquivo: a trava de segurança não aceita nada embutido no CSS
  renderer: { resolve: { alias }, plugins: [react(), devCsp], build: { assetsInlineLimit: 0 } }
})
