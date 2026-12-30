import { cpSync } from 'fs'
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve('src/shared') }
// Só no `npm run dev`: a recarga automática precisa de estilos e scripts embutidos. O aplicativo pronto mantém a trava completa.
const devCsp = {
  name: 'csp-dev', apply: 'serve' as const,
  transformIndexHtml: (html: string) => html.replace("script-src 'self'; style-src 'self'", "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws://localhost:*")
}
// O leitor de PDF precisa de tabelas de letras e decodificadores de imagem, que vão como arquivos ao lado da tela
const pdf = { name: 'pdf', apply: 'build' as const, closeBundle: () => { for (const d of ['cmaps', 'standard_fonts', 'wasm']) cpSync(resolve('node_modules/pdfjs-dist', d), resolve('out/renderer/pdf', d), { recursive: true, filter: (f) => !/\.wasm$|quickjs/i.test(f) }) } }
// Tudo vai embutido no pacote: o aplicativo pronto não precisa de node_modules
export default defineConfig({
  main: { resolve: { alias } },
  preload: { resolve: { alias }, build: { rollupOptions: { input: { index: resolve('src/preload/index.ts'), jogadores: resolve('src/preload/jogadores.ts') } } } },
  // Fontes sempre em arquivo: a trava de segurança não aceita nada embutido no CSS
  renderer: { resolve: { alias }, plugins: [react(), devCsp, pdf], build: { assetsInlineLimit: 0, rollupOptions: { input: { index: resolve('src/renderer/index.html'), jogadores: resolve('src/renderer/jogadores.html') } } } }
})
