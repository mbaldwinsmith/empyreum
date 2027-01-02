import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const licence = readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8')

const qrLicence = readFileSync(new URL('./vendor/qr-LICENSE', import.meta.url), 'utf8')
const searchLicence = readFileSync(new URL('./node_modules/minisearch/LICENSE.txt', import.meta.url), 'utf8')

export default defineConfig({
  base: './',
  publicDir: false,
  esbuild: { legalComments: 'inline' },
  build: {
    rollupOptions: {
      output: {
        banner: chunk => chunk.name === 'constellation' ? '/*!\n' + licence + '*/' : '/*!\n' + searchLicence + qrLicence + '*/'
      }
    }
  }
})
