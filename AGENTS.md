# AGENTS.md

Instrucciones para agentes que trabajen en este repositorio.

## Qué es

Monorepo del sitio web y sistema de gestión de Séptima Beauty Clinic. Tres partes: una web pública con su panel, una API y la base de datos en D1, más los entregables del proyecto en LaTeX.

## Estructura

- `apps/web`: TanStack Start con React 19, Tailwind 4 y coss ui. Es la única app que renderiza HTML.
- `apps/api`: un solo Worker con Hono. Tiene Better Auth, la lógica de negocio y los bindings de D1 y R2.
- `packages/db`: esquema Drizzle y migraciones de D1.
- `packages/shared`: contratos de Zod, tipos y estados del dominio, compartidos entre la API y la web.
- `packages/ui`: componentes compartidos entre apps. Vacío por ahora.
- `packages/config`: tsconfig base.
- `docs`: entregables en LaTeX con su PDF compilado. `preambulo.tex` es común a todos.
- `tools/apps-script`: el Apps Script que envía correos desde la cuenta de Gmail de la propietaria.

## Comandos

```bash
pnpm install
pnpm dev          # web y api en paralelo
pnpm build
pnpm typecheck    # tsrs en cada paquete
pnpm lint         # oxlint con el preset de Cloudflare
pnpm fmt          # oxfmt
pnpm db:generate  # SQL de migraciones desde el esquema
pnpm docs:build   # compila los entregables
```

## Reglas

**pnpm 12.** Los settings viven en `pnpm-workspace.yaml`, no en `.npmrc`: de ahí solo se leen auth, registry, TLS, proxy y local-address. Un setting desconocido es error de instalación. Las versiones compartidas van en el catálogo y se referencian con `"catalog:"`. Los scripts de build de dependencias se aprueban en `allowBuilds`; `onlyBuiltDependencies` y compañía son legado. Los flags booleanos van con `=`, por ejemplo `--frozen-lockfile=false`.

**Cloudflare.** No se usa `wrangler.jsonc` ni el comando `wrangler`. Cada app declara su Worker en `cloudflare.config.ts` y se opera con `cf`. Para migraciones: `cf d1 migrations apply <DATABASE_ID> --local` o sin `--local` para la base remota, con `--dir packages/db/migrations`. Nunca usar `drizzle-kit migrate` en la misma base: dos aplicadores distintos se pisan el registro.

**Base de datos.** Un cliente de Drizzle por request, porque D1 no tiene transacciones interactivas. El esquema se edita en `packages/db/src/schema.ts` y las migraciones se generan, no se escriben a mano.

**Auth.** Better Auth vive en la API, con el adaptador de Drizzle y el plugin de admin. La instancia se crea por request. La web no habla con la base ni con Better Auth directamente: consume la API. Sus endpoints cuelgan de `/api/v1/auth/*`, incluidos los de administración de usuarios en `/api/v1/auth/admin/*`.

**API.** Todo vive bajo `/api/v1`, y cada recurso es un dominio con su jerarquía REST: `services`, `reviews`, `clients`, `me`, más `auth`. No hay prefijos por audiencia (`/admin`, `/public`, `/panel`): la misma ruta sirve a la landing y al panel, y quien decide qué se ve y qué se puede hacer es el rol de la sesión. Los permisos se declaran en `apps/api/src/permissions.ts` con `createAccessControl` de Better Auth: un recurso por dominio y acciones por recurso. Cada handler pide la acción con `requirePermission({ service: ['update'] })` o, cuando el filtro depende del rol, consulta `can()` y devuelve menos columnas o menos filas. Los roles son `owner`, `staff` y `client`; `client` es el rol por defecto.

Para agregar un dominio: la tabla en `packages/db/src/schema.ts`, los esquemas de Zod en `packages/shared`, el recurso y sus acciones en `permissions.ts`, y el router en `apps/api/src/routes/v1/`. La migración se genera, no se escribe.

**Entorno local.** `apps/api` necesita `.dev.vars` con `BETTER_AUTH_SECRET`; hay un `.dev.vars.example` como plantilla. Ese archivo no se versiona.

**Lint y formato.** oxlint con el preset de `@cloudflare/oxlint-config` y backend de tipos `tsrs`; configuración en `oxlint.config.ts`. No hay ESLint, Prettier ni `tsc`. Lo vendorizado de coss ui (`src/components/ui`, los archivos `composer-*`, `utils.ts`, `use-media-query.ts`) y `routeTree.gen.ts` quedan fuera del lint porque se regeneran desde su registro o en cada build.

**Estilo de código.** Comillas simples, sin punto y coma, dos espacios, imports ordenados por el preset. Los componentes de interfaz salen de coss ui con `shadcn add @coss/<item>`; no se editan a mano salvo que se sepa que se pierde al actualizar.

**Entregables.** Toda la documentación del curso va en `docs/` con el `.tex` y el `.pdf` compilado. El PDF se versiona; los auxiliares de LaTeX están en `.gitignore`. Español neutro en los documentos, sin punto y coma ni guiones largos en el texto corrido.

## Commits

Mensajes en inglés y en formato conventional commits: `type(scope): subject`.

- Tipos: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`, `deps`.
- Scopes válidos: `web`, `api`, `db`, `ui`, `shared`, `config`, `docs`, `deps`, `repo`, `ci`.
- El subject va en minúscula, en imperativo y sin punto final. El cuerpo, si hace falta, explica el porqué y no el qué.
- Ejemplos: `feat(api): add session endpoint`, `fix(web): correct booking step counter`, `docs(docs): align objective deadlines`.
- commitlint revisa el mensaje en el hook `commit-msg` que instala lefthook; si falta, correr `pnpm exec lefthook install`.

## Lo que no se hace

- No agregar `wrangler.jsonc`, `.npmrc` con settings ni `pnpm-workspace.yaml` dentro de `apps/*` o `packages/*`.
- No crear `README.md`: las instrucciones van en este archivo.
- No mezclar aplicadores de migraciones ni editar migraciones ya generadas.
- No separar endpoints por audiencia (`/admin`, `/public`) ni decidir permisos por path: van en el rol de la sesión.
- No instalar dependencias con `npm` ni `yarn`.
