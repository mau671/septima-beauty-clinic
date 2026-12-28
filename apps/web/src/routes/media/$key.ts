import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/media/$key')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const server = await import('#/lib/api.server.ts')

        return server.readImage('posts', params.key)
      },
    },
  },
})
