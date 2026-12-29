import { env } from 'cloudflare:test'
import { exports } from 'cloudflare:workers'
import { expect, it } from 'vitest'

const REVIEWS = 'http://localhost:8788/api/v1/reviews'
const EMAIL = 'ana.resena@example.com'

it('no publica el correo de quien escribió la reseña', async () => {
  const now = Math.floor(Date.now() / 1000)
  await env.DB.prepare(
    `INSERT INTO review (id, authorName, authorEmail, rating, body, status, createdAt, updatedAt)
     VALUES ('publica', 'Ana', ?, 5, 'Excelente', 'approved', ?, ?)`,
  )
    .bind(EMAIL, now, now)
    .run()

  const bodies = await Promise.all(
    [REVIEWS, `${REVIEWS}/publica`].map(async (url) => (await exports.default.fetch(url)).text()),
  )

  for (const body of bodies) {
    expect(body).toContain('Excelente')
    expect(body).not.toContain(EMAIL)
  }
})
