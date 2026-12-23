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
- `tools/oxlint`: reglas propias de oxlint, como la convención de nombres de ruta.
- `tools/scripts`: comandos de una sola cosa, como migrar la base local o validar el mensaje de un commit.

## Comandos

```bash
pnpm install
pnpm dev          # web y api en paralelo
pnpm build
pnpm typecheck    # tsrs en cada paquete
pnpm lint         # oxlint con el preset de Cloudflare y las reglas propias
pnpm fmt          # oxfmt
pnpm db:generate  # SQL de migraciones desde el esquema
pnpm db:migrate   # aplica las migraciones a la base local
```

## Reglas

**pnpm 12.** Los settings viven en `pnpm-workspace.yaml`, no en `.npmrc`: de ahí solo se leen auth, registry, TLS, proxy y local-address. Un setting desconocido es error de instalación. Las versiones compartidas van en el catálogo y se referencian con `"catalog:"`. Los scripts de build de dependencias se aprueban en `allowBuilds`; `onlyBuiltDependencies` y compañía son legado. Los flags booleanos van con `=`, por ejemplo `--frozen-lockfile=false`.

**Cloudflare.** No se usa `wrangler.jsonc` ni el comando `wrangler`. Cada app declara su Worker en `cloudflare.config.ts` y se opera con `cf`. Para migraciones: `cf d1 migrations apply <DATABASE_ID> --local` o sin `--local` para la base remota, con `--dir packages/db/migrations`. Nunca usar `drizzle-kit migrate` en la misma base: dos aplicadores distintos se pisan el registro.

**Base de datos.** Un cliente de Drizzle por request, porque D1 no tiene transacciones interactivas. El esquema se edita en `packages/db/src/schema.ts` y las migraciones se generan, no se escriben a mano.

**Auth.** Better Auth vive en la API, con el adaptador de Drizzle y el plugin de admin. La instancia se crea por request. La web no habla con la base ni con Better Auth directamente: consume la API. Sus endpoints cuelgan de `/api/v1/auth/*`, incluidos los de administración de usuarios en `/api/v1/auth/admin/*`.

El `baseURL` es el origen del request que se está atendiendo, y de ahí salen también los orígenes que Better Auth da por confiables. Se pasa explícito al crear la instancia, en vez de dejar que lo deduzca: es el mismo valor y evita una advertencia por request. `WEB_ORIGIN` existe para el desarrollo local, donde la web corre en otro puerto. El correo no está conectado: sin `sendResetPassword` ni `sendVerificationEmail`, Better Auth responde `RESET_PASSWORD_DISABLED` y no manda nada. Cuando haya dominio, se agregan esas dos funciones y nada más. Tampoco hay CORS, porque el navegador nunca llama a la API.

**Roles.** No hay roles escritos en TypeScript. El catálogo de recursos y acciones vive en `apps/api/src/permissions.ts` porque es el contrato de la API, y qué acciones tiene cada rol vive en las tablas `role` y `rolePermission`. `loadAuthz` lee las dos en cada request y arma el mapa que consume el plugin de admin, así que crear un rol o cambiarle los permisos es escritura en la base y aplica en la petición siguiente: no hay caché que invalidar. El rol de quien se registra solo sale de `role.isDefault`, no de una constante. Sin roles sembrados la API responde `503 setup_required` en vez de atender con permisos a medias.

`user.role` guarda uno o varios nombres separados por coma, que es el formato que entiende el plugin. Los permisos se piden con `requirePermission({ role: ['update'] })` o se consultan con `can(c.get('authz'), role, permiso)` cuando la respuesta cambia según el rol. El chequeo de que exista al menos una cuenta con `user:['set-role']` se hace en la API: nadie puede quedar fuera de la administración, ni por error ni por gusto.

**Matriz de permisos.** El catálogo se comporta como una matriz de recursos por acciones, y cada acción declara lo que arrastra en `permissionRequires`: `service:update` exige `service:read`, `review:delete` exige moderar, `user:set-role` exige poder listar. La cascada es transitiva y se aplica al guardar, no en el panel, así que un request directo tampoco puede dejar un rol que edite lo que no puede ver. La respuesta del alta y de la edición trae `implied`, con el permiso que arrastró cada uno, para que el panel lo muestre marcado. `GET /api/v1/permissions` devuelve la matriz completa para dibujarla sin repetir el catálogo en la web.

**API.** Todo vive bajo `/api/v1`, y cada recurso es un dominio con su jerarquía REST: `services`, `reviews`, `clients`, `me`, `roles`, `permissions`, `users`, más `auth`. No hay prefijos por audiencia (`/admin`, `/public`, `/panel`): la misma ruta sirve a la landing y al panel, y quien decide qué se ve y qué se puede hacer es el rol de la sesión.

El rol de una cuenta se cambia con `PATCH /api/v1/users/$id` y un campo `role`, como cualquier otra edición; no hay un endpoint aparte para asignarlo. Crear cuentas, banearlas y cerrarles las sesiones lo resuelve el plugin de admin en `/api/v1/auth/admin/*`, con los mismos permisos.

Para agregar un dominio: la tabla en `packages/db/src/schema.ts`, los esquemas de Zod en `packages/shared`, el recurso y sus acciones en `permissions.ts`, y el router en `apps/api/src/routes/v1/`. La migración se genera, no se escribe. Agregar un recurso o una acción no le da permisos a nadie: hay que sumarlos al rol que corresponda desde el panel, o con una migración de datos si tiene que valer desde el primer arranque.

**Entorno local.** Los bindings de cada Worker salen de un `.env.development` en la carpeta de la app, que no se versiona: cada app tiene su `.env.example` como plantilla. En `apps/api` van `BETTER_AUTH_SECRET` y `WEB_ORIGIN` en `http://localhost:3000`, y en `apps/web` va `API_URL` en `http://localhost:8788`. Las pruebas corren en el modo `test`, así que la API tiene además un `.env.test` con los mismos dos valores. En producción no sale nada de acá: los tres llegan por `--secrets-file`, y los dos orígenes son el mismo valor porque el sitio tiene un solo hostname.

El identificador de la cuenta no hace falta en local: `cf login` lo deja en la sesión, y en CI entra por la variable `CLOUDFLARE_ACCOUNT_ID`. De un `.env` solo pasan a `process.env` las claves `CLOUDFLARE_*`, que es el único caso en que el archivo sirve para el CLI y no para el Worker.

**Primera vez en una máquina.** Node 22.18 o 24 (`.node-version`, y `engines` lo exige porque `oxlint.config.ts` es TypeScript) y `pnpm install` desde la raíz. Se copian `apps/api/.env.example` y `apps/web/.env.example` a `.env.development` en cada app, se corre `pnpm db:migrate` y después `pnpm dev`. No hace falta `cf login`: el desarrollo corre entero en local, y la sesión de Cloudflare solo se necesita para desplegar, para migrar contra la base remota o para tocar la cuenta.

`pnpm dev` levanta las dos apps: la web en `3000` y la API en `8788`. Cada una abre su inspector en un puerto propio, `9230` y `9229`, porque si no las dos piden el mismo y la segunda no arranca.

La base local se migra con `pnpm db:migrate`. El comando toma el identificador del binding en el config, porque `cf` no acepta el nombre, y aplica todo en `--local`; la base remota la migra el flujo de despliegue, no hay un comando equivalente a mano. La migración `0002_seed_roles` siembra los roles `owner` (Propietario), `staff` (Colaboradora) y `client` (Clienta), con `client` como rol por defecto: sin eso la API responde 503.

Para la primera cuenta con permisos, se registra normal y se le cambia el rol. Hace falta: quien se registra cae en `client`, que no tiene `user:set-role`, así que no puede ascender a nadie desde el panel.

```bash
cf d1 query <DATABASE_ID> --sql "UPDATE user SET role = 'owner' WHERE email = '...'"
```

Ese es el único cambio de rol por SQL que vale: de ahí en adelante los roles se administran desde el panel, porque cada cambio pasa por la regla de que quede alguien que pueda administrar.

Contra la base local ese comando no sirve: `cf d1 query --local` responde que no tiene equivalente. Ahí se toca el archivo de `.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/`, el que tenga la tabla `user`, con `sqlite3`.

## Despliegue

Dos flujos en `.github/workflows/`. Cada uno hace una cosa y los trabajos corren en paralelo salvo donde hay dependencia real.

- `ci.yml`: en cada pull request y en cada push a `main`. `lint`, `typecheck`, `test`, `migrations` y `build` como trabajos separados; `build` corre `cf deploy --dry-run` por app, que compila y valida sin credenciales y por eso también funciona en pull requests de forks.
- `deploy.yml`: en push a `main`. Primero `migrate` y después `deploy` de `api` y `web` en matriz, con el commit como mensaje de la versión.

El job `migrations` falla si el esquema cambió y el SQL no está commiteado, y también si una migración reconstruye una tabla (`DROP TABLE`, `PRAGMA foreign_keys = OFF`): D1 mantiene las claves foráneas siempre activas y un rebuild arrastra los borrados en cascada. Cuando un cambio necesita rebuild, se parte en migraciones aditivas.

**Un solo origen.** El sitio vive en `septima.maugp.com`, que la web declara como dominio propio en `domains`. La API se queda con `/api/v1/*` por una ruta de la zona, y las rutas ganan sobre el dominio propio en el mismo hostname: el navegador ve un solo origen y la cookie de sesión es del mismo sitio que la API que la firma. El hostname y la zona están escritos en los dos `cloudflare.config.ts` porque son parte de cómo se llama el producto, no valores de entorno, y no hay comodines de host ni orígenes por patrón.

**Recursos.** La base y el bucket se crean una vez, con `cf d1 create --name septima-db` y `cf r2 buckets create --name septima-media`, y no hay identificadores en variables de entorno. D1 lleva `id` y `name` en el binding: el nombre es lo que se lee y el id es la identidad que comparten el despliegue y la simulación local, porque el servidor de desarrollo indexa su base por ese id y sin él `cf d1 migrations apply --local` escribe en un archivo distinto del que abre el Worker. R2 va solo por nombre.

**Migraciones automáticas.** No hay que aplicarlas a mano ni repartir tokens: `deploy.yml` las corre en un job serializado antes de desplegar. El comando pide el identificador de la base y no su nombre, así que el job lo busca con `cf d1 list --name septima-db --fields uuid -q`, donde `-q` quita la línea de `result_info` y deja el JSON pelado para `jq`. Dos `apply` simultáneos se pisan el registro de `d1_migrations`, así que ese job no se cancela y el concurrency group no se comparte con nada más. En local sigue siendo `--local` y lo corre cada quien.

**Configuración de GitHub.** Secretos: `CLOUDFLARE_API_TOKEN` y `BETTER_AUTH_SECRET`. Variables: `CLOUDFLARE_ACCOUNT_ID` y `SITE_ORIGIN`, que vale `https://septima.maugp.com`. `SITE_ORIGIN` entra al despliegue como `API_URL` para la web y como `WEB_ORIGIN` para la API, porque en producción es el mismo origen para las dos, y cada app recibe solo las claves que declara. Lo que no vive en `cloudflare.config.ts` viaja en `--secrets-file`: `cf` no tiene una bandera para declarar un binding de texto al desplegar, y leer `process.env` obligaría a escribirlo en el archivo. El token es de cuenta y lleva seis permisos: `Workers Scripts Write`, `D1 Write`, `D1 Read` y `Workers R2 Storage Write` sobre la cuenta, más `Workers Routes Write` y `Zone Read` sobre `maugp.com`, que es lo que permite publicar la ruta de la API. Si algún día se parte en dos, el de migraciones solo necesita los dos de D1. Conviene rotarlo y usar `environment: production` con revisores.

El filtro `--name` de `cf d1 list` responde 401 con un token de cuenta, así que los workflows filtran con `jq` en vez de pedirlo.

## Rutas

Los nombres de archivo de las rutas son parte de la URL, así que la convención es una sola: **minúsculas, sin guiones y sin puntos**. No hay `/sign-in` ni `/password-reset`.

| Ruta | Archivo |
|---|---|
| `/` | `apps/web/src/routes/_site/index.tsx` |
| `/auth/signin` | `apps/web/src/routes/auth/signin.tsx` |
| `/auth/signup` | `apps/web/src/routes/auth/signup.tsx` |
| `/auth/password/recovery` | `apps/web/src/routes/auth/password/recovery.tsx` |
| `/console` | `apps/web/src/routes/_site/console/index.tsx` |

La convención es una regla propia de oxlint (`septima/route-filename`, en `tools/oxlint/routes.js`), así que `pnpm lint` la revisa junto con el resto y falla si aparece un guion, un punto o una mayúscula en un segmento de `apps/web/src/routes` o `apps/api/src/routes`. Los parámetros van como `$nombre` y las rutas de layout con `_` inicial, como los define TanStack Router.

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
- Sin trailers de coautoría de herramientas ni pies de generación: el commit lo firma quien escribe el cambio. Un `Co-Authored-By:` con una persona sí vale. El mismo hook corre `tools/scripts/check-commit-msg.mjs`, que rechaza el trailer de una herramienta.

## Lo que no se hace

- No agregar `wrangler.jsonc`, `.npmrc` con settings ni `pnpm-workspace.yaml` dentro de `apps/*` o `packages/*`.
- No crear `README.md`: las instrucciones van en este archivo.
- No mezclar aplicadores de migraciones ni editar migraciones ya generadas.
- No aplicar migraciones contra la base remota desde una laptop: las aplica el flujo de despliegue.
- No crear una base D1 por entorno ni sumar IaC (alchemy, SST, Terraform): `cloudflare.config.ts` y `cf` son la única fuente de verdad.
- No separar endpoints por audiencia (`/admin`, `/public`) ni decidir permisos por path: van en el rol de la sesión.
- No nombrar rutas con guiones, puntos ni mayúsculas: `pnpm lint` lo rechaza.
- No agregar `Co-Authored-By` de herramientas ni pies de "generado por" a los mensajes: el hook `commit-msg` lo rechaza.
- No escribir colores hex en los componentes: salen de los tokens de `apps/web/src/styles.css`.
- No llamar a la API desde el navegador ni leer `API_URL` fuera de un archivo `.server.ts`.
- No instalar dependencias con `npm` ni `yarn`.
