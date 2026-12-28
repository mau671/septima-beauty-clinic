import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/media/clinic/$key')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const server = await import('#/lib/api.server.ts')

        return server.readImage('clinic', params.key)
      },
    },
  },
})
