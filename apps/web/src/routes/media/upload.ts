import { createFileRoute } from '@tanstack/react-router'

/**
 * La subida de una imagen. No va por una función de servidor porque el
 * navegador necesita ver el avance, y `fetch` no cuenta los bytes que salen.
 *
 * El archivo pasa igual por la API antes de tocar el bucket, así que la
 * validación y el permiso siguen siendo los de siempre.
 */
export const Route = createFileRoute('/media/upload')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // La cookie viaja sola por ser el mismo sitio, pero un POST de otro
        // origen no tiene por qué poder escribir en el bucket.
        const origin = request.headers.get('origin')

        if (origin && new URL(origin).host !== new URL(request.url).host) {
          return Response.json({ error: 'forbidden' }, { status: 403 })
        }

        const form = await request.formData().catch(() => null)

        if (!form) {
          return Response.json({ error: 'invalid_image' }, { status: 400 })
        }

        const server = await import('#/lib/api.server.ts')
        const result = await server.uploadImage(form)

        return result.ok
          ? Response.json({ imageKey: result.data }, { status: 201 })
          : Response.json({ error: result.error }, { status: 400 })
      },
    },
  },
})
