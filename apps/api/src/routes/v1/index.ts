import { Hono } from 'hono'
import { resolveSession } from '../../middleware/session'
import { appointments } from './appointments'
import { clients } from './clients'
import { clinic } from './clinic'
import { me } from './me'
import { payments } from './payments'
import { permissions } from './permissions'
import { posts } from './posts'
import { reports } from './reports'
import { reviews } from './reviews'
import { roles } from './roles'
import { serviceSupplies } from './servicesupplies'
import { schedule } from './schedule'
import { services } from './services'
import { suppliers } from './suppliers'
import { supplies } from './supplies'
import { users } from './users'
import type { AppEnv } from '../../env'

/**
 * Versión 1 de la API. Cada recurso es un dominio con su propia jerarquía y
 * sus propios permisos; no hay prefijos por audiencia porque el rol de la
 * sesión ya decide qué se ve y qué se puede hacer.
 *
 * `/api/v1/auth/*` lo atiende Better Auth desde el entrypoint.
 */
export const v1 = new Hono<AppEnv>()

v1.use('*', resolveSession)

v1.get('/health', (c) => c.json({ ok: true, service: 'septima-api', version: 'v1' }))

v1.route('/schedule', schedule)
v1.route('/appointments', appointments)
v1.route('/services', services)
v1.route('/services', serviceSupplies)
v1.route('/supplies', supplies)
v1.route('/suppliers', suppliers)
v1.route('/posts', posts)
v1.route('/reports', reports)
v1.route('/reviews', reviews)
v1.route('/clients', clients)
v1.route('/clinic', clinic)
v1.route('/payments', payments)
v1.route('/me', me)
v1.route('/roles', roles)
v1.route('/permissions', permissions)
v1.route('/users', users)
