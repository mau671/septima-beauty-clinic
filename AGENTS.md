# AGENTS.md

Instrucciones para agentes que trabajen en este repositorio. Acá van las reglas
que hacen falta para cambiar el código sin romperlo, no el historial de lo que ya
se hizo.

## Qué es

Monorepo del sitio y del sistema de gestión de Séptima Beauty Clinic: una web
pública con su panel, una API y la base en D1, más los entregables del curso en
LaTeX.

## Estructura

- `apps/web`: TanStack Start con React 19, Tailwind 4 y coss ui. Es la única app que renderiza HTML y actúa de BFF de la API.
- `apps/api`: un Worker con Hono, Better Auth, la lógica de negocio y los bindings de D1 y R2.
- `packages/db`: esquema Drizzle y migraciones de D1.
- `packages/shared`: contratos de Zod, tipos y estados del dominio.
- `packages/ui`: componentes compartidos entre apps. Vacío por ahora.
- `packages/config`: tsconfig base.
- `docs`: entregables en LaTeX con su PDF compilado. `preambulo.tex` es común a todos.
- `tools/apps-script`: el Apps Script que envía correos desde el Gmail de la propietaria.
- `tools/oxlint`: reglas propias de oxlint.
- `tools/scripts`: comandos de una sola cosa.

## Comandos

```bash
pnpm install
pnpm dev          # web en 3000 y api en 8788, en paralelo
pnpm build
pnpm typecheck    # tsrs en cada paquete
pnpm lint         # oxlint con el preset de Cloudflare y las reglas propias
pnpm fmt          # oxfmt
pnpm db:generate  # SQL de migraciones desde el esquema
pnpm db:migrate   # aplica las migraciones a la base local
```

## Cómo se trabaja

**pnpm 12.** Los settings van en `pnpm-workspace.yaml`, no en `.npmrc`: de ahí
solo se leen auth, registry, TLS, proxy y local-address, y un setting desconocido
rompe la instalación. Las versiones compartidas van en el catálogo y se
referencian con `"catalog:"`. Los scripts de build de dependencias se aprueban en
`allowBuilds`; `onlyBuiltDependencies` y compañía son legado. Los flags booleanos
van con `=`, por ejemplo `--frozen-lockfile=false`. No instalar con `npm` ni
`yarn`.

**Cloudflare.** No existe `wrangler.jsonc` ni se usa `wrangler`: cada app declara
su Worker en `cloudflare.config.ts` y se opera con `cf`. Las migraciones se
aplican con `cf d1 migrations apply` (`--local` en desarrollo) y nunca con
`drizzle-kit migrate`, porque dos aplicadores se pisan el registro.

**Base de datos.** Un cliente de Drizzle por request, porque D1 no tiene
transacciones interactivas. El esquema se edita en `packages/db/src/schema.ts` y
las migraciones se generan; no se escriben ni se editan a mano.

**Auth.** Better Auth vive en la API, con el adaptador de Drizzle y el plugin de
admin, y la instancia se crea por request. La web no habla con la base ni con
Better Auth: consume la API. Sus endpoints cuelgan de `/api/v1/auth/*`, incluidos
los de administración en `/api/v1/auth/admin/*`.

No configures `baseURL` con una constante: `createAuth` recibe el origen del
request y de ahí salen también los orígenes confiables. `WEB_ORIGIN` solo cubre
el desarrollo, donde la web corre en otro puerto. No hay CORS, porque el navegador
nunca llama a la API.

El correo no está conectado: sin `sendResetPassword` ni `sendVerificationEmail`,
Better Auth responde `RESET_PASSWORD_DISABLED` y no manda nada. Conectar un
proveedor es agregar esas dos funciones y nada más.

**Roles.** Ningún rol está escrito en TypeScript. El catálogo de recursos y
acciones vive en `apps/api/src/permissions.ts`, que es el contrato de la API, y
qué acciones tiene cada rol vive en las tablas `role` y `rolePermission`.
`loadAuthz` las lee en cada request, así que cambiar permisos es escritura en la
base y aplica en la petición siguiente. El rol de quien se registra sale solo de
`role.isDefault`. Sin roles sembrados la API responde `503 setup_required` en vez
de atender con permisos a medias.

`user.role` guarda nombres separados por coma, que es el formato del plugin. Los
permisos se piden con `requirePermission({ role: ['update'] })` o se consultan
con `can(c.get('authz'), role, permiso)` cuando la respuesta cambia según el rol.
La API verifica que quede al menos una cuenta con `user:['set-role']`: nadie
puede salir de la administración.

**Matriz de permisos.** Cada acción declara lo que arrastra en
`permissionRequires`, y la cascada es transitiva y se aplica al guardar, no en el
panel: un request directo tampoco puede dejar un rol que edite lo que no puede
leer. El alta y la edición devuelven `implied` con lo que arrastró cada permiso, y
`GET /api/v1/permissions` entrega la matriz para que la web no repita el catálogo.

**API.** Todo vive bajo `/api/v1` y cada recurso es un dominio con jerarquía REST:
`services`, `reviews`, `clients`, `me`, `roles`, `permissions`, `users` y `auth`.
No hay prefijos por audiencia (`/admin`, `/public`, `/panel`): la misma ruta sirve
a la landing y al panel, y el rol de la sesión decide qué se ve y qué se puede
hacer. El rol de una cuenta se cambia con `PATCH /api/v1/users/$id` y un campo
`role`, no con un endpoint aparte.

Para agregar un dominio: la tabla en `packages/db/src/schema.ts`, los esquemas de
Zod en `packages/shared`, el recurso y sus acciones en `permissions.ts`, el router
en `apps/api/src/routes/v1/`, y la migración generada. Sumar un recurso o una
acción no le da permisos a nadie: hay que dárselos al rol desde el panel, o con
una migración de datos si tiene que valer desde el primer arranque.

**Rutas.** El nombre del archivo es parte de la URL: minúsculas, sin guiones y sin
puntos, sin `/sign-in` ni `/password-reset`. Los parámetros van como `$nombre` y
los layouts con `_` inicial. `pnpm lint` lo hace cumplir con la regla
`septima/route-filename` de `tools/oxlint/routes.js`.

| Ruta | Archivo |
|---|---|
| `/` | `apps/web/src/routes/_site/index.tsx` |
| `/auth/signin` | `apps/web/src/routes/auth/signin.tsx` |
| `/auth/signup` | `apps/web/src/routes/auth/signup.tsx` |
| `/auth/password/recovery` | `apps/web/src/routes/auth/password/recovery.tsx` |
| `/console` | `apps/web/src/routes/console/index.tsx` |

La cabecera y el pie son del sitio público y viven en el layout `_site`; las
rutas de `/auth/*` y `/console` quedan fuera. Las de auth se muestran solas,
centradas, y la consola trae su propio armazón: barra lateral, cabecera con la
miga de pan y el contenido adentro, el del bloque `sidebar-08` de shadcn montado
sobre los componentes de coss. Por eso no lleva la cabecera ni el pie del sitio.

La landing no invita a iniciar sesión: quien llega es clientela y el acceso del
equipo vive discreto en el pie. Ese enlace dice "Acceso del equipo" y va a
`/auth/signin`; con sesión abierta pasa a decir "Abrir consola" y va a
`/console`, sin sumar botones a la cabecera. La sesión se resuelve en el
`beforeLoad` de la ruta raíz para que el HTML salga ya con el estado correcto.
Sin sesión, `/console` redirige a `/auth/signin`; con sesión, `/auth/*` redirige
a `/console`.

**La web es un BFF.** El navegador nunca llama a la API ni ve su URL: las
pantallas usan funciones de servidor (`src/lib/session.ts`) y el puente real está
en `src/lib/api.server.ts`, que lee el binding `API_URL`. Ese archivo termina en
`.server.ts` a propósito: el build impide importarlo desde el cliente. Las cookies
de la API se reemiten con `appendResponseHeader` y los datos de la landing se
validan con los esquemas de `@septima/shared`.

**Entorno local.** Los bindings salen de un `.env.development` por app, que no se
versiona; cada app tiene su `.env.example` como plantilla. En `apps/api` van
`BETTER_AUTH_SECRET` y `WEB_ORIGIN` en `http://localhost:3000`; en `apps/web`,
`API_URL` en `http://localhost:8788`. Los valores que usan las pruebas están
declarados en `apps/api/vitest.config.ts`, así que corren sin ningún archivo sin
versionar.

En una máquina nueva: Node 22.18 o 24 (`.node-version`), `pnpm install`, copiar
los dos `.env.example` a `.env.development`, `pnpm db:migrate` y `pnpm dev`. No
hace falta `cf login`: la sesión de Cloudflare solo se usa para desplegar, migrar
la base remota o tocar la cuenta.

Cada app abre su inspector en un puerto propio, `9230` la web y `9229` la API,
porque si no las dos piden el mismo y la segunda no arranca.

`pnpm db:migrate` toma el identificador del binding en el config, porque `cf` no
acepta el nombre, y aplica en `--local`. La migración `0002_seed_roles` siembra
`owner`, `staff` y `client`, con `client` por defecto.

La primera cuenta con permisos se registra normal y se le cambia el rol: quien se
registra cae en `client`, que no tiene `user:set-role` y no puede ascender a nadie
desde el panel.

```bash
cf d1 query <DATABASE_ID> --sql "UPDATE user SET role = 'owner' WHERE email = '...'"
```

Es el único cambio de rol por SQL que vale; después los roles se administran desde
el panel. Contra la base local ese comando no existe (`cf d1 query --local` no
tiene equivalente): se usa `sqlite3` sobre el archivo de
`.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/` que tenga la tabla `user`.

## Despliegue

Dos flujos en `.github/workflows/`, con los trabajos en paralelo salvo donde hay
dependencia real. `ci.yml` corre en cada pull request y en cada push a `main`:
`lint`, `typecheck`, `test`, `migrations` y `build`, donde `build` es `cf deploy
--dry-run`, que compila y valida sin credenciales y por eso también sirve en forks.
`deploy.yml` corre en push a `main`: primero `migrate` y después `deploy` de `api`
y `web` en matriz, con el commit como mensaje de la versión.

El job `migrations` falla si el esquema cambió sin SQL commiteado y si una
migración reconstruye una tabla (`DROP TABLE`, `PRAGMA foreign_keys = OFF`): D1
mantiene las claves foráneas siempre activas y un rebuild arrastra los borrados en
cascada. Un cambio que necesite rebuild se parte en migraciones aditivas.

**Un solo origen.** El sitio vive en `septima.maugp.com`, que la web declara en
`domains`; la API se queda con `/api/v1/*` por una ruta de la zona, porque las
rutas ganan sobre el dominio propio en el mismo hostname. El navegador ve un solo
origen y la cookie es del mismo sitio que la API que la firma. El hostname y la
zona están escritos en los `cloudflare.config.ts` porque son el nombre del
producto, no valores de entorno. No hay comodines de host ni orígenes por patrón.

La web llama a la API por ese mismo hostname y el destino vive en una ruta de la
zona, así que el Worker de la web carga `global_fetch_strictly_public`: sin ese
flag el subrequest vuelve como error 1042, la sesión nunca se lee y ninguna
pantalla recibe datos. No lo quites, y no lo reemplaces por una URL pública.

**Recursos.** La base y el bucket se crean una vez, con `cf d1 create --name
septima-db` y `cf r2 buckets create --name septima-media`, y no hay identificadores
en variables. D1 lleva `id` y `name`: el id es la identidad que comparten el
despliegue y la simulación local, porque el servidor de desarrollo indexa su base
por ese id y sin él las migraciones locales escriben en un archivo que el Worker
no abre. R2 va solo por nombre.

**Migraciones automáticas.** `deploy.yml` las aplica en un job serializado antes
de desplegar. El comando pide el identificador, así que el job lo busca con
`cf d1 list --fields name,uuid -q` y `jq`; no uses `--name` en ese comando, que con
un token de cuenta responde 401. Dos `apply` a la vez se pisan el registro, así
que el job no se cancela y su concurrency group no se comparte con nada más.

**Configuración de GitHub.** Secretos: `CLOUDFLARE_API_TOKEN` y
`BETTER_AUTH_SECRET`. Variables: `CLOUDFLARE_ACCOUNT_ID` y `SITE_ORIGIN`
(`https://septima.maugp.com`), que el despliegue reparte como `API_URL` para la web
y `WEB_ORIGIN` para la API, porque en producción es el mismo origen. Lo que no vive
en `cloudflare.config.ts` viaja en `--secrets-file`: `cf` no tiene bandera para
declarar un binding de texto al desplegar. El token es de cuenta y lleva `Workers
Scripts Write`, `D1 Write`, `D1 Read` y `Workers R2 Storage Write` sobre la cuenta,
más `Workers Routes Write` y `Zone Read` sobre `maugp.com`.

## Lint, formato y estilo

oxlint con el preset de `@cloudflare/oxlint-config` y `tsrs` como backend de
tipos; configuración en `oxlint.config.ts`. No hay ESLint, Prettier ni `tsc`. Lo
vendorizado de coss ui (`src/components/ui`, los `composer-*`, `utils.ts`,
`use-media-query.ts`) y `routeTree.gen.ts` quedan fuera del lint porque se
regeneran desde su registro o en cada build.

Comillas simples, sin punto y coma, dos espacios, imports ordenados por el preset.
Los componentes de interfaz salen de coss ui con `shadcn add @coss/<item>`; no se
editan a mano salvo que se sepa que se pierde al actualizar.

**Marcas.** Los logos de redes y de proveedores salen del registro de svgl con
`shadcn add @svgl/<marca>` y quedan en `src/components/ui/svgs`. El registro los
entrega con los ids del SVG original (`a`, `b`, `c`), que chocan entre sí cuando
dos marcas comparten página porque `url(#a)` resuelve al primero del documento:
se les antepone un prefijo por archivo (`ig-`, `fb-`, `gg-`) y eso se pierde si
se vuelven a generar. Los iconos de la interfaz son de Hugeicons y se piden por
nombre desde `src/components/Icon.tsx`.

**Skills.** Viven en `.agents/skills/`. Las de registry se instalan con `pnpm dlx
skills@latest add <owner/repo> --skill <nombre>` y quedan anotadas en
`skills-lock.json` con su commit, así que se actualizan desde su origen. Las
propias se escriben ahí con `SKILL.md` y frontmatter de `name` y `description`. Las
de este repo son `llm-ui-smells` y `write-simply`.

**Marca.** Las imágenes están en `apps/web/public/brand/`: `logo-on-light.png` va
sobre fondo claro y lo usan la cabecera, el hero y el pie, `logo-on-dark.png` es su
par para fondo oscuro, y `logo-black.png` y `logo-white.png` son los monocromos.
`favicon.png` y `apple-touch-icon.png` se derivan de `logo-on-light.png` con
ImageMagick, no se dibujan a mano.

La tipografía es de la familia **Geist**, auto-hospedada con Fontsource: **Geist
Variable** para la interfaz y el texto (`--font-sans` y `--font-heading`) y **Geist
Serif** para los titulares de la landing (`--font-display`). La serif viene en un
solo peso, así que la jerarquía de esos títulos sale del tamaño y del color, no del
grosor, y por eso `--font-heading` se queda en la sans: es la que usan las tarjetas
y los diálogos de coss. El wordmark de la cabecera va en **Jost Variable**
(`--font-logo`), que es la letra del logo. Los dos subconjuntos latinos se precargan
desde `__root.tsx` y hay un `@font-face` de respaldo con las métricas corregidas,
compartido por la sans y la serif porque la familia usa las mismas. Cambiar de
familia son tres cosas: el import, el token y la ruta del precargado.

La lámina de `docs/brand/color-palette.jpeg` manda, sin agregados: carbón
`#3d3d3d` texto principal, carbón oscuro `#303030` menú y botones, blanco
`#ffffff` fondo general, negro `#000000` detalles y acentos, gris claro `#eeeeee`
bordes y separadores, beige `#e5d2c4` fondo de tarjetas, beige oscuro `#d8c1b1` y
menta `#dbfff5` fondos de imagen dentro de tarjetas, y el degradado dorado
`#7e5c2d → #af8c56 → #f6e8bf`, que es solo del aro del logo. Los estados que la
lámina no cubre son mezclas con blanco o negro y están comentados en `styles.css`.
En los componentes se usan las utilidades (`bg-card`, `bg-brand-mint`,
`bg-brand-gold-light`), nunca un hex suelto.

**Entregables.** Toda la documentación del curso va en `docs/` con el `.tex` y el
`.pdf` compilado; el PDF se versiona y los auxiliares están en `.gitignore`. Las
figuras van en `docs/figures/` con ruta relativa, `figures/archivo.png`. El signo
de apertura se escribe `\textquestiondown{}` y no como carácter suelto, porque el
motor lo compone como libra. Antes de un `\section` que pueda caer al pie va
`\needspace{6\baselineskip}`. Español neutro, sin punto y coma ni guiones largos
en el texto corrido.

## Commits

Mensajes en inglés y conventional commits: `type(scope): subject`.

- Tipos: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `build`, `ci`, `chore`, `deps`.
- Scopes: `web`, `api`, `db`, `ui`, `shared`, `config`, `docs`, `deps`, `repo`, `ci`.
- Subject en minúscula, en imperativo y sin punto final, incluso en siglas: `api`, no `API`.
- El cuerpo explica el porqué y no pasa de 100 caracteres por línea, que es lo que revisa commitlint.
- commitlint y el chequeo de autoría corren en el hook `commit-msg` de lefthook; si falta, `pnpm exec lefthook install`.
- Sin trailers de coautoría de herramientas ni pies de generación: el commit lo firma quien escribe el cambio. Un `Co-Authored-By:` con una persona sí vale.

## Lo que no se hace

- No agregar `wrangler.jsonc`, `.npmrc` con settings ni `pnpm-workspace.yaml` dentro de `apps/*` o `packages/*`.
- No crear `README.md` ni sumar secciones a este archivo por cada cambio: acá van las reglas para trabajar, no el historial.
- No mezclar aplicadores de migraciones ni editar migraciones ya generadas.
- No aplicar migraciones contra la base remota desde una laptop: las aplica el flujo de despliegue.
- No crear una base D1 por entorno ni sumar IaC (alchemy, SST, Terraform): `cloudflare.config.ts` y `cf` son la única fuente de verdad.
- No separar endpoints por audiencia (`/admin`, `/public`) ni decidir permisos por path: van en el rol de la sesión.
- No nombrar rutas con guiones, puntos ni mayúsculas: `pnpm lint` lo rechaza.
- No agregar `Co-Authored-By` de herramientas ni pies de "generado por".
- No escribir colores hex en los componentes: salen de los tokens de `apps/web/src/styles.css`.
- No llamar a la API desde el navegador ni leer `API_URL` fuera de un archivo `.server.ts`.
- No instalar dependencias con `npm` ni `yarn`.
