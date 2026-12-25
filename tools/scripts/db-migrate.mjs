#!/usr/bin/env node

/**
 * Aplica las migraciones a la base local.
 *
 * `cf d1 migrations apply` pide el identificador de la base y rechaza el nombre
 * y el binding, así que se lee del config, que es donde está escrito. La
 * migración de producción no existe acá: la corre el flujo de despliegue.
 */

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import process from 'node:process'

const APP = 'apps/api'
const CONFIG = join(APP, 'cloudflare.config.ts')
const MIGRATIONS = '../../packages/db/migrations'
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/

const id = readFileSync(CONFIG, 'utf8').match(UUID)?.[0]

if (!id) {
  console.error(`No encontré el identificador de la base en ${CONFIG}.`)
  process.exit(1)
}

// Desde la carpeta de la app: `cf` busca el config en el directorio actual.
// Se corre con Node y no desde `.bin`, porque en Windows ese ejecutable tiene otro nombre.
const result = spawnSync(
  process.execPath,
  [
    resolve(APP, 'node_modules/cf/bin/cf'),
    'd1',
    'migrations',
    'apply',
    id,
    '--local',
    '--dir',
    MIGRATIONS,
  ],
  { cwd: APP, stdio: 'inherit' },
)

process.exit(result.status ?? 1)
