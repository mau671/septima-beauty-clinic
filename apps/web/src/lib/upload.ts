import type { ConsoleResult } from './console.ts'

/** Un campo de texto de la respuesta, si vino y es texto. */
function readString(body: unknown, key: string): string | undefined {
  if (typeof body !== 'object' || body === null) {
    return undefined
  }

  const entry: [string, unknown] | undefined = Object.entries(body).find(([name]) => name === key)

  return typeof entry?.[1] === 'string' ? entry[1] : undefined
}

/**
 * Sube un archivo y avisa el avance real. Es agnóstico del destino: recibe la
 * ruta a la que va, así el mismo helper sirve para la portada, las
 * publicaciones o lo que venga.
 *
 * Va con `XMLHttpRequest` y no con `fetch` porque solo el primero cuenta los
 * bytes que salen del navegador.
 */
export function uploadImage(
  file: Blob,
  onProgress: (fraction: number) => void,
  endpoint = '/media/upload',
): Promise<ConsoleResult<string>> {
  return new Promise((resolve) => {
    const form = new FormData()
    form.set('image', file, 'imagen')

    const request = new XMLHttpRequest()
    request.open('POST', endpoint)
    request.responseType = 'json'

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(event.loaded / event.total)
      }
    }

    request.onload = () => {
      const body: unknown = request.response
      const sent = request.status >= 200 && request.status < 300
      const imageKey = readString(body, 'imageKey')

      resolve(
        sent && imageKey
          ? { ok: true, data: imageKey }
          : { ok: false, error: readString(body, 'error') ?? 'unexpected' },
      )
    }

    // Sin red el navegador no da código: es el mismo caso que la API llama offline.
    request.onerror = () => resolve({ ok: false, error: 'offline' })
    request.send(form)
  })
}
