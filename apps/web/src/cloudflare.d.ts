/**
 * Los bindings que `cloudflare.config.ts` declara para este Worker. Se declaran
 * a mano porque en esta app no se corre `cf workers types`: los tipos de
 * Workers traen su propia lib y chocan con el DOM que necesita React.
 */
declare module 'cloudflare:workers' {
  const env: {
    API_URL?: string
  }

  export { env }
}
