/**
 * Regla de oxlint para los nombres de archivo de las rutas. La convención es una
 * sola y no depende del criterio de cada quien: minúsculas, sin guiones y sin
 * puntos.
 *
 *   apps/web/src/routes/   archivos de ruta de TanStack Router
 *   apps/api/src/routes/   routers de Hono
 *
 * Los segmentos con `$` son parámetros y pueden ir en camelCase. Los que empiezan
 * con `_` son layouts y los nombra el framework.
 *
 * Es una regla y no un script aparte porque el nombre del archivo es parte de la
 * URL: conviene que falle en el mismo lugar que el resto del lint.
 */

const STATIC_SEGMENT = /^[a-z0-9_]+$/
const PARAM_SEGMENT = /^\$[A-Za-z0-9_]+$/

const TARGETS = [
  { dir: '/apps/web/src/routes/', extensions: ['.tsx', '.ts'], params: true },
  { dir: '/apps/api/src/routes/', extensions: ['.ts'], params: false },
]

function relativePath(filename) {
  const normalized = filename.replaceAll('\\', '/')
  const index = normalized.indexOf('/apps/')

  return index === -1 ? normalized : normalized.slice(index)
}

function segmentsFor(path, target) {
  const rest = path.slice(path.indexOf(target.dir) + target.dir.length)
  const extension = target.extensions.find((ext) => rest.endsWith(ext))

  return extension ? rest.slice(0, -extension.length).split('/') : null
}

const rule = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Los archivos de ruta van en minúscula, sin guiones ni puntos',
    },
    schema: [],
  },
  create(context) {
    const path = relativePath(context.filename ?? context.getFilename?.() ?? '')
    const target = TARGETS.find(
      (candidate) =>
        path.startsWith(candidate.dir) && candidate.extensions.some((ext) => path.endsWith(ext)),
    )

    if (!target) {
      return {}
    }

    const segments = segmentsFor(path, target)

    if (!segments) {
      return {}
    }

    return {
      Program(node) {
        for (const segment of segments) {
          const isParam = segment.startsWith('$')
          const valid = isParam
            ? target.params && PARAM_SEGMENT.test(segment)
            : STATIC_SEGMENT.test(segment)

          if (valid) {
            continue
          }

          context.report({
            node,
            message:
              `El segmento "${segment}" usa caracteres no permitidos. ` +
              (isParam
                ? 'Los parámetros van como $nombre, sin guiones.'
                : 'Van en minúscula, sin guiones ni puntos.'),
          })
        }
      },
    }
  },
}

export default {
  meta: { name: 'septima' },
  rules: { 'route-filename': rule },
}
