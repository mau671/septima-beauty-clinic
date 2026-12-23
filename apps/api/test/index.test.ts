import { exports } from 'cloudflare:workers'
import { expect, it } from 'vite-plus/test'

it('reports health under the versioned API', async () => {
  const response = await exports.default.fetch('http://localhost:8788/api/v1/health')

  expect(response.status).toBe(200)
  expect(await response.json()).toEqual({ ok: true, service: 'septima-api', version: 'v1' })
})

it('rejects the clients resource without a session', async () => {
  const response = await exports.default.fetch('http://localhost:8788/api/v1/clients')

  expect(response.status).toBe(401)
  expect(await response.json()).toEqual({ error: 'unauthorized' })
})
