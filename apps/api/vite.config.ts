import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite-plus'

// El lint y el formato viven en la raíz del monorepo (oxlint, oxfmt, tsrs).
export default defineConfig({
  plugins: [cloudflare()],
})
