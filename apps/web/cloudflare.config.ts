import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'septima-web',
    compatibilityDate: '2026-12-20',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    // El Worker de la API. En local corre en otro puerto; al desplegar apunta
    // a la URL del Worker `septima-api`, o a un service binding si se prefiere
    // que no pase por internet.
    env: {
      API_URL: bindings.text('http://localhost:8788'),
    },
  },
})
