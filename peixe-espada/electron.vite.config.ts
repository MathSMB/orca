import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'electron-vite'

export default defineConfig({
  main: {
    build: {
      externalizeDeps: true,
      rollupOptions: { input: { index: 'src/sistema/index.ts', hospedeiro: 'src/hospedeiro/index.ts' } }
    }
  },
  preload: {
    build: {
      rollupOptions: {
        input: { index: 'src/ponte/index.ts' },
        // Com o isolamento ligado, a ponte precisa ser um arquivo CommonJS.
        output: { format: 'cjs', entryFileNames: '[name].cjs' }
      }
    }
  },
  renderer: {
    root: 'src/tela',
    build: { rollupOptions: { input: 'src/tela/index.html' } },
    plugins: [react(), tailwindcss()]
  }
})
