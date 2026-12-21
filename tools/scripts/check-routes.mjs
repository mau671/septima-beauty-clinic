#!/usr/bin/env node

/**
 * Revisa los nombres de archivo de las rutas. La convención es una sola y no
 * depende del criterio de cada quien: minúsculas, sin guiones y sin puntos.
 *
 *   apps/web/src/routes/**\/      archivos de ruta de TanStack Router
 *   apps/api/src/routes/**\/      routers de Hono
 *
 * Los segmentos con `$` son parámetros y pueden ir en camelCase. `__root`,
 * `index` y los segmentos con `_` inicial son parte del framework.
 */

import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import process from 'node:process'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const TARGETS = [
  { dir: 'apps/web/src/routes', extensions: ['.tsx', '.ts'], param: true },
  { dir: 'apps/api/src/routes', extensions: ['.ts'], param: false },
]

const STATIC_SEGMENT = /^[a-z0-9_]+$/
const PARAM_SEGMENT = /^\$[A-Za-z0-9_]+$/

function walk(dir) {
  const entries = []

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)

    if (entry.isDirectory()) {
      entries.push(...walk(full))
      continue
    }

    entries.push(full)
  }

  return entries
}

function violations(target) {
  const base = join(ROOT, target.dir)
  const problems = []

  for (const file of walk(base)) {
    const extension = target.extensions.find((ext) => file.endsWith(ext))

    if (!extension) {
      continue
    }

    const path = relative(base, file)
    const segments = path.slice(0, -extension.length).split('/')

    for (const segment of segments) {
      const isParam = segment.startsWith('$')
      const valid = isParam ? PARAM_SEGMENT.test(segment) : STATIC_SEGMENT.test(segment)

      if (!valid) {
        problems.push(
          `${target.dir}/${path}: el segmento "${segment}" usa caracteres no permitidos. ` +
            (isParam
              ? 'Los parámetros van como $nombre, sin guiones.'
              : 'Van en minúscula, sin guiones ni puntos.'),
        )
      }
    }
  }

  return problems
}

const problems = TARGETS.flatMap(violations)

if (problems.length > 0) {
  console.error('Rutas fuera de la convención:\n')

  for (const problem of problems) {
    console.error(`  ${problem}`)
  }

  console.error(`\n${problems.length} problema(s). Ver AGENTS.md, sección "Rutas".`)
  process.exit(1)
}

console.log('Rutas: convención respetada.')
