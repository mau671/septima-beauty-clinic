import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite-plus'

// El lint y el formato viven en la raíz del monorepo (oxlint, oxfmt, tsrs).
//
// El inspector va en un puerto propio porque `pnpm dev` levanta las dos apps a
// la vez y la web toma el 9229 por defecto.
export default defineConfig({
  plugins: [cloudflare({ inspectorPort: 9229 })],
})
