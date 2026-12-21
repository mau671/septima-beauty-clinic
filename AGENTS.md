# AGENTS.md

Instrucciones para agentes que trabajen en este repositorio.

## Qué es

Monorepo del sitio web y sistema de gestión de Séptima Beauty Clinic. Tres partes: una web pública con su panel, una API y la base de datos en D1, más los entregables del proyecto en LaTeX.

## Estructura

- `apps/web`: TanStack Start con React 19, Tailwind 4 y coss ui. Es la única app que renderiza HTML y actúa de BFF de la API: el navegador nunca ve la URL del otro Worker.
- `apps/api`: un solo Worker con Hono. Tiene Better Auth, la lógica de negocio y los bindings de D1 y R2.
- `packages/db`: esquema Drizzle y migraciones de D1.
- `packages/shared`: contratos de Zod, tipos y estados del dominio, compartidos entre la API y la web.
- `packages/ui`: componentes compartidos entre apps. Vacío por ahora.
- `packages/config`: tsconfig base.
- `docs`: entregables en LaTeX con su PDF compilado. `preambulo.tex` es común a todos.
- `tools/apps-script`: el Apps Script que envía correos desde la cuenta de Gmail de la propietaria.
- `tools/scripts`: revisiones que corren en `pnpm lint`, como la convención de rutas.

## Comandos

```bash
pnpm install
pnpm dev          # web y api en paralelo
pnpm build
pnpm typecheck    # tsrs en cada paquete
pnpm lint         # oxlint con el preset de Cloudflare y la revisión de rutas
pnpm check:routes # solo la convención de nombres de ruta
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

La base local se migra con `cf d1 migrations apply <DATABASE_ID> --local --dir packages/db/migrations` una vez que exista la base (`cf d1 create`). Para la primera cuenta con permisos, se registra normal y se le cambia el rol:

```bash
cf d1 query <DATABASE_ID> --sql "UPDATE user SET role = 'owner' WHERE email = '...'"
```

## Rutas

Los nombres de archivo de las rutas son parte de la URL, así que la convención es una sola: **minúsculas, sin guiones y sin puntos**. No hay `/sign-in` ni `/password-reset`.

| Ruta | Archivo |
|---|---|
| `/` | `apps/web/src/routes/_site/index.tsx` |
| `/auth/signin` | `apps/web/src/routes/auth/signin.tsx` |
| `/auth/signup` | `apps/web/src/routes/auth/signup.tsx` |
| `/auth/password/recovery` | `apps/web/src/routes/auth/password/recovery.tsx` |
| `/console` | `apps/web/src/routes/_site/console/index.tsx` |

`pnpm lint` corre además `tools/scripts/check-routes.mjs`, que falla si aparece un guion, un punto o una mayúscula en un segmento de `apps/web/src/routes` o `apps/api/src/routes`. Los parámetros van como `$nombre` y las rutas de layout con `_` inicial, como los define TanStack Router.

La cabecera y el pie son del sitio público y viven en el layout `_site`; las rutas de `/auth/*` quedan fuera de él y se muestran solas, centradas.

**La landing no invita a iniciar sesión.** Quien llega al sitio es clientela; el acceso del equipo vive discreto en el pie y la cabecera solo muestra "Abrir consola" cuando hay sesión. La sesión se resuelve en el `beforeLoad` de la ruta raíz, así el HTML sale ya con el estado correcto. `/console` redirige a `/auth/signin` sin sesión, y `/auth/*` redirige a `/console` con sesión abierta.

**La web es un BFF.** El navegador nunca llama a la API ni ve su URL: las pantallas usan funciones de servidor (`src/lib/session.ts`) y el puente real está en `src/lib/api.server.ts`, que sí lee el binding `API_URL` de `cloudflare.config.ts`. Ese archivo termina en `.server.ts` a propósito: el build impide importarlo desde el cliente. Las cookies de la API se reemiten a la web con `appendResponseHeader`, y los datos de la landing se validan con los esquemas de `@septima/shared`.

**Lint y formato.** oxlint con el preset de `@cloudflare/oxlint-config` y backend de tipos `tsrs`; configuración en `oxlint.config.ts`. No hay ESLint, Prettier ni `tsc`. Lo vendorizado de coss ui (`src/components/ui`, los archivos `composer-*`, `utils.ts`, `use-media-query.ts`) y `routeTree.gen.ts` quedan fuera del lint porque se regeneran desde su registro o en cada build.

**Skills.** Viven en `.agents/skills/`. Las de registry se instalan con `pnpm dlx skills@latest add <owner/repo> --skill <nombre>` y quedan anotadas en `skills-lock.json` con su commit, así que no se editan a mano: se actualizan desde su origen. Las propias se escriben ahí mismo, con `SKILL.md` y frontmatter de `name` y `description`. Las de este repo son `llm-ui-smells`, para auditar una pantalla antes de publicarla, y `write-simply`, para la prosa. Una sesión abierta las ve después de `/reload`.

**Estilo de código.** Comillas simples, sin punto y coma, dos espacios, imports ordenados por el preset. Los componentes de interfaz salen de coss ui con `shadcn add @coss/<item>`; no se editan a mano salvo que se sepa que se pierde al actualizar.

**Marca.** Los archivos están en `apps/web/public/brand/`: `logo-on-light.png` es el que va sobre fondo claro y el que usan la cabecera, el hero y el pie, `logo-on-dark.png` es su par para fondo oscuro, y `logo-black.png` y `logo-white.png` son los monocromos. `favicon.png` y `apple-touch-icon.png` se derivan de `logo-on-light.png` con ImageMagick, no se dibujan a mano.

La tipografía es **Instrument Sans Variable**, auto-hospedada con Fontsource. El subconjunto latino se precarga desde `__root.tsx` y hay un `@font-face` de respaldo con las métricas de la fuente corregidas, para que el intercambio no mueva el texto. Si se cambia de familia, hay que tocar las tres cosas: el import, el token `--font-sans` y la ruta del precargado.

La lámina está en `docs/brand/color-palette.jpeg` y sus roles son los que declara, sin agregados: carbón `#3d3d3d` texto principal, carbón oscuro `#303030` menú y botones, blanco `#ffffff` fondo general, negro `#000000` detalles y acentos, gris claro `#eeeeee` bordes y separadores, beige `#e5d2c4` fondo de tarjetas, beige oscuro `#d8c1b1` y menta `#dbfff5` fondo de imágenes dentro de tarjetas, y el degradado dorado `#7e5c2d → #af8c56 → #f6e8bf`, que es solo del aro del logo. Los estados que la lámina no cubre (hover, foco, texto atenuado) son mezclas de esos colores con blanco o negro y están comentados en `styles.css`. En los componentes se usan las utilidades (`bg-card`, `bg-brand-mint`, `bg-brand-gold-light`), nunca un hex suelto.

**Entregables.** Toda la documentación del curso va en `docs/` con el `.tex` y el `.pdf` compilado. El PDF se versiona; los auxiliares de LaTeX están en `.gitignore`. Las figuras van en `docs/figures/` y se incluyen con la ruta relativa, `figures/archivo.png`. El signo de apertura se escribe `\textquestiondown{}` y no como carácter suelto, porque el motor lo compone como libra. Antes de un `\section` que pueda caer al pie de la página va `\needspace{6\baselineskip}`. Español neutro en los documentos, sin punto y coma ni guiones largos en el texto corrido.

## Commits

Mensajes en inglés y en formato conventional commits: `type(scope): subject`.

- Tipos: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`, `deps`.
- Scopes válidos: `web`, `api`, `db`, `ui`, `shared`, `config`, `docs`, `deps`, `repo`, `ci`.
- El subject va en minúscula, en imperativo y sin punto final. El cuerpo, si hace falta, explica el porqué y no el qué.
- Ejemplos: `feat(api): add session endpoint`, `fix(web): correct booking step counter`, `docs(docs): align objective deadlines`.
- commitlint revisa el mensaje en el hook `commit-msg` que instala lefthook; si falta, correr `pnpm exec lefthook install`.
- Sin trailers de coautoría de herramientas ni pies de generación: el commit lo firma quien escribe el cambio. Un `Co-Authored-By:` con una persona sí vale. El mismo hook corre `tools/scripts/check-commit-msg.mjs`, que rechaza el trailer de una IA.

## Lo que no se hace

- No agregar `wrangler.jsonc`, `.npmrc` con settings ni `pnpm-workspace.yaml` dentro de `apps/*` o `packages/*`.
- No crear `README.md`: las instrucciones van en este archivo.
- No mezclar aplicadores de migraciones ni editar migraciones ya generadas.
- No separar endpoints por audiencia (`/admin`, `/public`) ni decidir permisos por path: van en el rol de la sesión.
- No nombrar rutas con guiones, puntos ni mayúsculas: `pnpm lint` lo rechaza.
- No agregar `Co-Authored-By` de herramientas ni pies de "generado por" a los mensajes: el hook `commit-msg` lo rechaza.
- No escribir colores hex en los componentes: salen de los tokens de `apps/web/src/styles.css`.
- No llamar a la API desde el navegador ni leer `API_URL` fuera de un archivo `.server.ts`.
- No instalar dependencias con `npm` ni `yarn`.
