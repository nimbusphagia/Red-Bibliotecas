# Red de Gestión Bibliotecaria

Aplicación web para gestionar las bibliotecas de una red de instituciones,
desarrollada para un equipo de bibliotecología que clasifica, organiza y
gestiona las bibliotecas de distintos clientes.

La usan dos públicos: el personal de cada institución, que presta, recibe
libros, ordena la estantería e imprime tejuelos, y el equipo que implementa las
bibliotecas y mantiene su catálogo.

## Contexto

El equipo ofrece la renovación y la gestión de bibliotecas como un servicio:
cataloga la colección, ordena la estantería, etiqueta los ejemplares y deja a
la institución lista para prestar. Después, el personal de cada institución se
encarga del día a día y el equipo sigue a cargo de la catalogación y de las
decisiones que afectan a la colección.

Por eso la aplicación tiene dos áreas separadas. Cada cuenta entra
directamente a la suya y no ve la otra: el personal de una institución trabaja
en su biblioteca y el equipo trabaja sobre toda la red.

El personal de una biblioteca no suele tener formación en bibliotecología y a
menudo rota con el tiempo. Por eso las tareas habituales, como prestar,
devolver o etiquetar, buscan entenderse por sí solas, y las pantallas avisan
antes de que algo salga mal, por ejemplo al prestar un ejemplar dañado o con
el tejuelo desactualizado.

## La biblioteca

### Inicio

La pantalla de inicio reúne lo que se usa a diario: atajos para prestar y
devolver, las cifras de libros, préstamos y tejuelos de la biblioteca, los
préstamos pendientes y un mapa de calor con la actividad del año. Si la
institución tiene varias bibliotecas, desde aquí se cambia a otra.

### Libros

El listado muestra el catálogo disponible para la institución y, por defecto,
solo los libros que tienen ejemplares en la biblioteca. Cada libro se presenta
con su categoría, ISBN, año, país, descriptores y páginas, y un indicador con
la cantidad de ejemplares que necesitan atención. La búsqueda y los filtros
permiten encontrar un libro por cualquiera de sus datos.

Un libro nuevo se registra en dos pasos. En el primero se completan los datos
del libro, su colección y su serie; en el segundo, su clasificación y los
ejemplares que se van a ingresar. Las categorías, subcategorías, autores y
editoriales que todavía no existen se crean desde el mismo formulario. Al
terminar, la página del libro ofrece crear su tejuelo para esos ejemplares y,
si coincide con el de otro libro, insiste hasta resolver el conflicto.

La página de cada libro muestra sus datos, sus ejemplares con su estante y su
estado, y su patrón de tejuelo.

### Tejuelos

Cada ejemplar tiene un estado según lo que tiene pegado en el lomo: pendiente,
al día o desactualizado, cuando cambió un dato del libro que forma parte del
tejuelo. La página de tejuelos lista los ejemplares de la biblioteca, por
defecto los que aún no tienen tejuelo, para elegir cuáles imprimir. Las
etiquetas se imprimen en hojas A4 de 24 tejuelos.

### Estantería

Los ejemplares se ordenan en estantes. Cada estante muestra los ejemplares que
contiene, y desde la página de reorganización se pueden elegir varios
ejemplares disponibles y moverlos a otro estante de una vez.

### Préstamos

Un préstamo nuevo se arma eligiendo al lector y los ejemplares. La fecha de
devolución se calcula según el rol del lector y solo se pueden elegir
ejemplares disponibles, con un aviso si alguno está dañado o tiene el tejuelo
desactualizado. Cada préstamo puede llevar notas.

Al devolver, cada ejemplar se resuelve por separado como devuelto, devuelto
dañado, perdido o descartado.

### Lectores

Cada lector tiene una página con sus préstamos abiertos, su historial de los
últimos 12 meses y su reputación, que el sistema calcula a partir de los
retrasos, daños y pérdidas: nuevo, confiable, regular o en riesgo. La
reputación se ve con un color en el listado, para reconocer de un vistazo a
quién conviene revisar antes de prestar.

### Movimientos

El inventario se registra como movimientos: entradas por compra o donación y
salidas por pérdida o descarte. Cada movimiento queda firmado por quien lo hizo
y muestra los ejemplares que incluye. Para dar de baja ejemplares se eligen los
que están disponibles y se indica el motivo.

### Roles

Cada institución tiene dos tipos de cuenta:

- **Bibliotecario**: encargado de la biblioteca. Cataloga, organiza la
  estantería y registra entradas y salidas.
- **Auxiliar**: personal de apoyo. Presta, devuelve, registra lectores,
  ingresa ejemplares e imprime tejuelos.

Quien entra con una contraseña asignada por otra cuenta debe elegir una nueva
antes de seguir.

## La plataforma

El equipo que implementa las bibliotecas trabaja en un área aparte, desde la
que configura las instituciones y sus bibliotecas, mantiene el catálogo
compartido por toda la red y la clasificación (Dewey y tabla de Málaga). Esta
área todavía está en desarrollo.

## Aspectos técnicos

La aplicación está hecha con Angular 22, con componentes standalone y signals,
en TypeScript. Los componentes de interfaz vienen de spartan/ui sobre Tailwind
CSS 4, los iconos de Lucide, los gráficos de Unovis y las validaciones se hacen
con Zod.

El código se organiza por área. `features/library` contiene las pantallas de
la biblioteca y `features/platform` las del equipo; `core` guarda la sesión y
los guards, y `shared` los componentes, formularios y utilidades comunes. Cada
área se carga por separado y los guards de ruta deciden por rol a cuál entra
cada cuenta, así que el código de un área no se descarga desde la otra.

Los datos vienen de una API REST. La sesión se maneja con una cookie del
servidor y, si expira o falta el cambio de contraseña, la aplicación redirige
a la pantalla correspondiente.

## Ejecutar el proyecto

Requiere Node y pnpm. El repositorio también incluye un `flake.nix` para
usuarios de Nix.

    pnpm install
    pnpm start

La aplicación queda en `http://localhost:4200` y redirige las llamadas a
`/api` hacia `http://localhost:8080`, donde debe estar corriendo la API (ver
`proxy.conf.json`).

Las pruebas usan Vitest:

    pnpm test

## Demo pública

El front se publica en Vercel con `vercel.json`: compila con `pnpm build` y
reenvía `/api/*` a la API en Render, así las cookies de sesión y CSRF quedan en
el mismo sitio. Si la URL del servicio en Render cambia, hay que cambiarla en
el `destination` de ese reenvío. Cómo se despliegan la API y la base está en el
README de SpringLMS.

Cuando la API corre en modo demo, el login no se muestra: sin sesión, la app
entra sola con la cuenta demo (`POST /api/auth/demo`). Una franja arriba avisa
que es una demo, y se ocultan cerrar sesión, el cambio de contraseña y las
acciones sobre el personal. Mientras la demo se restablece, el login muestra un
aviso con un botón para reintentar.
