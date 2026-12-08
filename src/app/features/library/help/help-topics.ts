import {
  lucideClipboardClock,
  lucideSwatchBook,
  lucideHouse,
  lucideLibrary,
  lucideMousePointerClick,
  lucideNotebookPen,
  lucideRocket,
  lucideTags,
  lucideUserRound,
  lucideUsers,
} from '@ng-icons/lucide';
import { lucideShelvingUnit } from '../../../shared/ui/icons';
import { hue } from '../../../shared/ui/hues';
import type { Status } from '../../../shared/ui/status-badge';
import { LABEL_STATUSES } from '../labels/label';
import { LOAN_OUTCOMES, LOAN_STATUSES } from '../loans/loan';
import { REPUTATIONS } from '../visitors/visitor';

/** Un tema de la ayuda: qué es, cómo se hace y qué tener en cuenta. */
export interface HelpTopic {
  id: string;
  title: string;
  icon: string;
  /** Una línea, en su tarjeta de la portada. */
  summary: string;
  /** La página de la que trata, para ir desde la ayuda. */
  link?: { label: string; href: string };
  intro: string;
  steps?: string[];
  tips?: string[];
}

/** Las páginas de la ayuda con su tarjeta en la portada, en orden (para anterior y siguiente). */
export type HelpPage = Pick<HelpTopic, 'id' | 'title' | 'icon' | 'summary'>;

/** Los temas, en el orden del menú. */
export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'empezar',
    title: 'Primeros pasos',
    summary: 'La biblioteca de trabajo, el menú y quién puede hacer qué.',
    icon: lucideRocket,
    intro:
      'Todo lo que ves es de tu biblioteca de trabajo: sus libros, sus préstamos y sus movimientos. Si trabajas en más de una biblioteca, elige en cuál estás desde la parte de arriba del menú o desde Mi cuenta.',
    steps: [
      'Usa el menú de la izquierda para moverte entre las secciones. En el móvil, ábrelo con el botón de arriba.',
      'Comprueba arriba del menú que estás en la biblioteca correcta.',
      'Si una lista es larga, usa el buscador y los filtros. Los filtros activos se ven como chips que puedes quitar.',
      'Pasa el ratón sobre un icono para ver su nombre.',
    ],
    tips: [
      'Hay dos tipos de cuenta: Bibliotecario y Personal. El Personal presta, devuelve y consulta. Algunas acciones, como sacar ejemplares del inventario o marcarlos como dañados, solo las hace el Bibliotecario.',
      'Si un botón está gris, pasa el ratón por encima: te dice por qué no se puede usar.',
    ],
  },
  {
    id: 'inicio',
    title: 'Inicio',
    summary: 'El resumen de la biblioteca y la actividad de cada día.',
    icon: lucideHouse,
    link: { label: 'Ir al inicio', href: '/inicio' },
    intro:
      'Un resumen de la biblioteca de un vistazo: los préstamos pendientes, las cifras de libros, préstamos y tejuelos, y la actividad de cada día.',
    tips: [
      'Los botones «Prestar» y «Devolver» de arriba llevan directo a un préstamo nuevo o a la lista de préstamos.',
      'En el calendario de actividad, cuanto más oscuro es un día, más préstamos, devoluciones y movimientos hubo. Detente sobre un día para ver el detalle.',
    ],
  },
  {
    id: 'libros',
    title: 'Libros',
    summary: 'Buscar libros, registrar uno nuevo y agregar ejemplares.',
    icon: lucideLibrary,
    link: { label: 'Ir a Libros', href: '/libros' },
    intro:
      'El catálogo: cada libro con sus datos (autor, editorial, categoría…) y los ejemplares que tiene la biblioteca. Un libro es la obra; un ejemplar es cada copia física.',
    steps: [
      'Busca el libro por título, autor, editorial o serie, y ábrelo para ver su ficha y sus ejemplares.',
      'Si la biblioteca recibe más copias de un libro que ya existe, agrégalas con «Nuevo» en los ejemplares de su página.',
      'Si el libro no está en el catálogo, regístralo con «Nuevo» en la lista de libros: llena sus datos y, al final, cuántos ejemplares entran.',
      'Para corregir sus datos, usa «Editar» en la página del libro.',
    ],
    tips: ['Antes de registrar un libro, búscalo: es probable que ya esté en el catálogo.'],
  },
  {
    id: 'ejemplares',
    title: 'Acciones de un ejemplar',
    summary: 'Qué hace cada botón de un ejemplar.',
    icon: lucideMousePointerClick,
    intro:
      'En la página de un libro y en la de un estante, cada ejemplar tiene una fila de botones con iconos. Desde ahí se hace casi todo lo que le pasa a un ejemplar.',
    steps: [
      'Estante: lleva al estante donde está guardado.',
      'Reportar: márcalo como Dañado (pide el motivo) o como Perdido (lleva a Registrar salida con el motivo Pérdida ya elegido).',
      'Reparar: aparece en lugar de Reportar cuando está dañado. Pide el motivo y vuelve a quedar en buen estado.',
      'Tejuelo: lleva a Tejuelos con el ejemplar ya marcado para imprimir o actualizar su tejuelo. Si el libro aún no tiene patrón, te deja crearlo.',
      'Prestar: abre un préstamo nuevo con el ejemplar ya marcado.',
      'Devolver: aparece cuando está prestado y abre su préstamo con el ejemplar resaltado.',
    ],
    tips: [
      'Un ejemplar prestado no se puede marcar como dañado ni perdido: eso se indica al devolverlo.',
    ],
  },
  {
    id: 'estanteria',
    title: 'Estantería',
    summary: 'Los estantes y cómo mover ejemplares entre ellos.',
    icon: lucideShelvingUnit,
    link: { label: 'Ir a Estantería', href: '/libros/estantes' },
    intro:
      'Los estantes de la biblioteca y los ejemplares guardados en cada uno. El estante general es donde van los ejemplares si no se elige otro.',
    steps: [
      'Elige un estante de la lista para ver sus ejemplares.',
      'Crea uno con «Nuevo» o cambia su nombre y descripción con «Editar».',
      'Para cambiar ejemplares de sitio, usa «Reorganizar»: márcalos (pueden ser de estantes distintos) y pulsa «Mover» para llevarlos juntos a otro estante.',
    ],
    tips: ['Puedes mover hasta 100 ejemplares a la vez.'],
  },
  {
    id: 'tejuelos',
    title: 'Tejuelos',
    summary: 'Imprimir tejuelos y marcarlos como puestos.',
    icon: lucideTags,
    link: { label: 'Ir a Tejuelos', href: '/libros/tejuelos' },
    intro:
      'El tejuelo es la etiqueta que va en el lomo del libro para saber dónde va. Cada libro tiene un patrón de tejuelo en la biblioteca, y de ese patrón sale el de cada ejemplar.',
    steps: [
      'Marca los ejemplares que necesitan tejuelo. Al entrar se muestran los «Sin etiquetar».',
      'Pulsa «Imprimir»: se abre un PDF con sus tejuelos, listo para imprimir. Siguen marcados.',
      'Pega los tejuelos en los libros.',
      'Pulsa «Actualizar» para dejarlos como «Etiquetados».',
    ],
    tips: [
      'Si cambias el patrón de un libro, sus ejemplares quedan «Desactualizados»: imprime los nuevos y actualízalos cuando estén puestos.',
      'Pulsa «Actualizar» solo cuando el tejuelo ya esté pegado en el libro.',
    ],
  },
  {
    id: 'prestamos',
    title: 'Préstamos',
    summary: 'Prestar libros a un visitante y registrar las devoluciones.',
    icon: lucideNotebookPen,
    link: { label: 'Ir a Préstamos', href: '/prestamos' },
    intro:
      'Los libros que se llevan los visitantes. Cada préstamo es de un visitante, puede tener varios ejemplares y vence a los 14 días.',
    steps: [
      'Para prestar, ve a «Nuevo», busca al visitante y marca los ejemplares que se lleva.',
      'Si hace falta, añade una nota y pulsa «Crear préstamo».',
      'Para devolver, abre el préstamo y pulsa el botón de devolver en cada ejemplar: elige «Devuelto» o «Devuelto con daños».',
      'El préstamo se cierra solo cuando se devuelven todos sus ejemplares.',
    ],
    tips: [
      'Cada visitante tiene un máximo de libros a la vez, según su rol. Si tiene libros atrasados, no puede llevarse más hasta devolverlos.',
      'Si un ejemplar no vuelve, el Bibliotecario puede marcarlo como «Perdido» o «Descartar» desde el préstamo: sale del inventario.',
      'Lo que pasa con cada devolución cuenta para la reputación del visitante.',
    ],
  },
  {
    id: 'visitantes',
    title: 'Visitantes',
    summary: 'Registrar visitantes, su reputación y cuántos libros pueden llevarse.',
    icon: lucideUsers,
    link: { label: 'Ir a Visitantes', href: '/prestamos/visitantes' },
    intro:
      'Las personas que usan la biblioteca: estudiantes, profesores y otros. Son de toda la institución, así que el mismo visitante puede pedir libros en varias bibliotecas.',
    steps: [
      'Busca al visitante por su nombre o regístralo con «Nuevo».',
      'Elige su rol y, si es estudiante, su grado.',
      'En su página ves sus préstamos, su reputación y cuántos libros más puede llevarse.',
    ],
    tips: [
      'La reputación se calcula con lo que ha devuelto en los últimos 12 meses: a tiempo, tarde, con daños o perdido.',
    ],
  },
  {
    id: 'movimientos',
    title: 'Movimientos',
    summary: 'El historial del inventario y cómo sacar ejemplares.',
    icon: lucideClipboardClock,
    link: { label: 'Ir a Movimientos', href: '/inventario' },
    intro:
      'El historial de lo que entra y sale del inventario: quién lo hizo, cuándo, por qué y con qué ejemplares.',
    steps: [
      'Abre un movimiento de la lista para ver su detalle.',
      'Para sacar ejemplares del inventario, ve a «Registrar salida» y marca los que salen.',
      'Pulsa «Registrar salida», elige el motivo (pérdida, daño, descarte u otro), añade una nota si quieres y confírmalo.',
    ],
    tips: [
      'Solo el Bibliotecario registra salidas, de hasta 100 ejemplares a la vez.',
      'Los ejemplares prestados no aparecen para sacar: si se pierden, se marcan desde su préstamo.',
    ],
  },
  {
    id: 'cuenta',
    title: 'Mi cuenta',
    summary: 'Tu contraseña, tu biblioteca y las cuentas del personal.',
    icon: lucideUserRound,
    link: { label: 'Ir a Mi cuenta', href: '/cuenta' },
    intro:
      'Tus datos, la biblioteca donde trabajas, tu contraseña y el cierre de sesión. Se abre desde tu nombre, abajo en el menú.',
    steps: [
      'Cambia tu contraseña con «Contraseña».',
      'Si trabajas en varias bibliotecas, cambia de biblioteca con el botón junto a su nombre.',
      'Pulsa «Cerrar sesión» al terminar, sobre todo en un ordenador compartido.',
    ],
    tips: [
      'El Bibliotecario gestiona aquí las cuentas del personal de su institución: las crea con «Nueva cuenta», y puede cambiarles el nombre, restablecerles la contraseña y desactivarlas o activarlas.',
    ],
  },
];

/** Un grupo de estados con lo que significa cada uno, en el glosario. */
export interface HelpStates {
  title: string;
  states: { status: Status; meaning: string }[];
}

const meanings = <K extends string>(
  statuses: Record<K, Status>,
  meaning: Partial<Record<K, string>>,
) =>
  (Object.keys(statuses) as K[]).map((k) => ({
    status: statuses[k],
    meaning: meaning[k] ?? statuses[k].description ?? '',
  }));

/** Los estados que se ven en la aplicación y qué quieren decir. */
export const HELP_STATES: HelpStates[] = [
  {
    title: 'Tejuelo de un ejemplar',
    states: meanings(LABEL_STATUSES, {
      LABELLED: 'Tiene pegado el tejuelo correcto.',
      OUTDATED: 'Tiene pegado un tejuelo viejo: hay que imprimir y pegar el nuevo.',
      UNLABELLED: 'Aún no tiene tejuelo pegado.',
      NO_PATTERN: 'Su libro todavía no tiene patrón de tejuelo en la biblioteca.',
    }),
  },
  {
    title: 'Préstamo',
    states: meanings(LOAN_STATUSES, {
      OPEN: 'Le faltan ejemplares por devolver y aún no vence.',
      OVERDUE: 'Ya pasó su fecha de vencimiento y le faltan ejemplares por devolver.',
      CLOSED: 'Ya se resolvieron todos sus ejemplares.',
    }),
  },
  {
    title: 'Ejemplar al devolverlo',
    states: meanings(LOAN_OUTCOMES, {
      RETURNED: 'Volvió en buen estado.',
      RETURNED_DAMAGED: 'Volvió, pero hay que repararlo.',
      LOST: 'No volvió: sale del inventario.',
      DISCARDED: 'Se dio de baja: sale del inventario.',
    }),
  },
  {
    title: 'Reputación de un visitante',
    states: meanings(REPUTATIONS, {
      NEW: 'Ha devuelto menos de 3 libros en los últimos 12 meses.',
      RELIABLE: 'Devuelve casi siempre a tiempo y en buen estado.',
      REGULAR: 'Tiene bastantes atrasos, daños o pérdidas para los libros que ha devuelto.',
      AT_RISK: 'Ha perdido 3 libros o más, o perdió 2 y además suele devolverlos tarde o dañados.',
    }),
  },
];

export const HELP_STATES_PAGE: HelpPage = {
  id: 'estados',
  title: 'Estados',
  icon: lucideSwatchBook,
  summary: 'Qué significa cada etiqueta de color.',
};

/** Todas, en orden: los temas y, al final, los estados. */
export const HELP_PAGES: HelpPage[] = [...HELP_TOPICS, HELP_STATES_PAGE];

/**
 * El icono de una página de la ayuda en un círculo de `size`, de un tono de la paleta según su
 * orden.
 */
export const helpIcon = (page: HelpPage, size = 'size-9') =>
  `flex ${size} shrink-0 items-center justify-center rounded-full border ${hue(HELP_PAGES.indexOf(page))}`;
