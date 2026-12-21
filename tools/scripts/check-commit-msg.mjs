#!/usr/bin/env node

/**
 * Rechaza que el mensaje lleve a una herramienta como coautora. El commit
 * firma quien escribe el cambio; los pies de "generado por" y los trailers de
 * coautoría automática no aportan nada al historial y ensucian el `git log`.
 *
 * Corre desde el hook `commit-msg` de lefthook, así que no depende de que cada
 * quien se acuerde.
 */

import { readFileSync } from 'node:fs'
import process from 'node:process'

const FORBIDDEN = [
  {
    pattern:
      /^co-authored-by:.*\b(mistral|vibe|anthropic|claude|openai|gpt|copilot|gemini|cursor)\b/im,
    reason: 'trailer de coautoría de una herramienta',
  },
  {
    pattern: /^generated (by|with)\b/im,
    reason: 'pie de generación automática',
  },
  {
    pattern: /^\s*🤖/m,
    reason: 'pie con emoji de bot',
  },
]

const path = process.argv[2]

if (!path) {
  console.error('Uso: check-commit-msg.mjs <archivo-con-el-mensaje>')
  process.exit(1)
}

let message

try {
  message = readFileSync(path, 'utf8')
} catch {
  console.error(`No se pudo leer ${path}`)
  process.exit(1)
}

// Las líneas que empiezan con # son comentarios de git y no llegan al commit.
const body = message
  .split('\n')
  .filter((line) => !line.startsWith('#'))
  .join('\n')

for (const { pattern, reason } of FORBIDDEN) {
  if (pattern.test(body)) {
    console.error('\nMensaje rechazado: contiene un ' + reason + '.')
    console.error('El commit se firma solo con el autor: quitá esa línea y volvé a intentar.')
    console.error('Ver AGENTS.md, sección "Commits".\n')
    process.exit(1)
  }
}
