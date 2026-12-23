import { defineConfig } from 'vite'
import { devtools } from '@tanstack/devtools-vite'

import { tanstackStart } from '@tanstack/react-start/plugin/vite'

import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cloudflare } from '@cloudflare/vite-plugin'

const config = defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    devtools(),
    // El inspector va en un puerto propio: la API toma el 9229 y las dos apps
    // arrancan juntas con `pnpm dev`.
    cloudflare({ viteEnvironment: { name: 'ssr' }, inspectorPort: 9230 }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
})

export default config
