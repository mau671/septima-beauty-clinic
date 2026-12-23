import { bindings, defineConfig } from 'cf/config'

/**
 * La web es un BFF: el navegador nunca llama a la API ni ve su URL.
 *
 * En producción la web y la API comparten hostname, así que `API_URL` es el
 * mismo origen del sitio y `/api/v1/*` lo atiende la API por una ruta. Existe
 * como valor aparte porque en desarrollo la API corre en otro puerto.
 */
export default defineConfig({
  worker: {
    name: 'septima-web',
    compatibilityDate: '2026-12-20',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    domains: ['septima.maugp.com'],
    env: {
      API_URL: bindings.secret(),
    },
  },
})
