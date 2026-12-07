import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { toCopy, type CopyResponse } from '../copies/copy';
import { Session } from '../../../core/auth/session';
import {
  pageParams,
  toPage,
  type Option,
  type Page,
  type PagedModel,
} from '../../../shared/models';
import type { Library } from '../working-library';
import {
  fullName,
  type BookCopy,
  type BookForm,
  type BookListItem,
  type BookListParams,
  type BookSort,
  type BookStock,
  type CatalogStats,
  type Contributor,
  type CopyEntry,
  type LabelPart,
  type LabelPattern,
} from './book';

interface BookResponse {
  id: number;
  institutionId: number | null;
  title: string;
  description: string | null;
  writers: AuthorResponse[];
  illustrators: AuthorResponse[];
  translators: AuthorResponse[];
  editors: AuthorResponse[];
  publisher: Named | null;
  collection: Named | null;
  collectionVolume: number | null;
  series: Named | null;
  seriesVolume: number | null;
  category: Named | null;
  subcategory: Named | null;
  country: string | null;
  publicationYear: number | null;
  pageCount: number | null;
  isbn: string | null;
  deweyNumber: string | null;
  tags: Named[];
  /** Solo en la lista del catálogo de una institución. */
  copies: CopyCount | null;
  active: boolean;
}

interface CopyCount {
  total: number;
  available: number;
  damaged: number;
  outdatedLabels: number;
}

/** Existencias de todo el catálogo (o de una biblioteca), no de una página. */
interface StockSummary {
  books: number;
  copies: CopyCount;
}

interface Named {
  id: number;
  name: string;
}

interface AuthorResponse {
  id: number;
  firstName: string;
  lastName: string | null;
}

interface BookCopyResponse extends CopyResponse {
  shelfId: number;
  shelfName: string;
}

interface LabelSuggestionResponse {
  existing: boolean;
  text: string;
  parts: {
    part: LabelPart;
    required: boolean;
    editable: boolean;
    value: string | null;
    base: string | null;
    alternatives: string[];
    malaga: { code: string; entry: string | null; qualifier: string | null }[];
  }[];
}

export interface BookCopyParams {
  bookId: number;
  library: Library;
  limit: number;
  offset: number;
}

const OPTIONS_LIMIT = 20;
/**
 * Para traer de una vez las listas cortas (categorías, colecciones...): la página
 * más grande que da SpringLMS, que recorta en silencio las que pidan más.
 */
const ALL_LIMIT = 100;

/** Campos de orden en el backend; el título desempata. */
const SORT_FIELDS: Record<BookSort, string[]> = {
  title: ['title'],
  author: ['author.lastName', 'author.firstName'],
  publisher: ['publisher.name'],
};

/** Colaborador con el nombre como «Nombre Apellidos». */
const toContributor = (a: AuthorResponse): Contributor => ({
  id: a.id,
  name: fullName(a),
});

const toListItem = (b: BookResponse): BookListItem => ({
  id: b.id,
  title: b.title,
  description: b.description || null,
  writers: b.writers.map(toContributor),
  illustrators: b.illustrators.map(toContributor),
  translators: b.translators.map(toContributor),
  editors: b.editors.map(toContributor),
  publisher: b.publisher,
  collection: b.collection && {
    id: b.collection.id,
    name: b.collection.name,
    volume: b.collectionVolume,
  },
  series: b.series && { id: b.series.id, name: b.series.name, volume: b.seriesVolume },
  category: b.category,
  subcategory: b.subcategory,
  country: b.country || null,
  publicationYear: b.publicationYear,
  pageCount: b.pageCount,
  isbn: b.isbn || null,
  deweyNumber: b.deweyNumber || null,
  tags: b.tags.map((t) => t.name),
  copies: b.copies?.total ?? null,
  damagedCopies: b.copies?.damaged ?? 0,
  outdatedLabels: b.copies?.outdatedLabels ?? 0,
  shared: b.institutionId === null,
  active: b.active,
});

const toOptions = (page: PagedModel<Named>): Option[] =>
  page.content.map((n) => ({ id: n.id, label: n.name }));

const toNamedOption = (n: Named): Option => ({ id: n.id, label: n.name });
const toOption = (n: Named | null): Option | null => n && toNamedOption(n);
const authorOption = (a: AuthorResponse): Option => ({ id: a.id, label: fullName(a) });
const ids = (options: Option[]) => options.map((o) => o.id);

const toForm = (b: BookResponse): BookForm => ({
  title: b.title,
  description: b.description ?? '',
  writers: b.writers.map(authorOption),
  illustrators: b.illustrators.map(authorOption),
  translators: b.translators.map(authorOption),
  editors: b.editors.map(authorOption),
  publisher: toOption(b.publisher),
  collection: toOption(b.collection),
  collectionVolume: b.collectionVolume,
  series: toOption(b.series),
  seriesVolume: b.seriesVolume,
  category: toOption(b.category),
  subcategory: toOption(b.subcategory),
  country: b.country ?? '',
  publicationYear: b.publicationYear,
  pageCount: b.pageCount,
  isbn: b.isbn ?? '',
  deweyNumber: b.deweyNumber ?? '',
  tags: b.tags.map((t) => ({ id: t.id, label: t.name })),
});

/** `BookRequest` de SpringLMS: el volumen solo con su colección o serie. */
const toRequest = (f: BookForm) => ({
  title: f.title,
  description: f.description,
  writerIds: ids(f.writers),
  illustratorIds: ids(f.illustrators),
  translatorIds: ids(f.translators),
  editorIds: ids(f.editors),
  publisherId: f.publisher?.id ?? null,
  collectionId: f.collection?.id ?? null,
  collectionVolume: f.collection ? f.collectionVolume : null,
  seriesId: f.series?.id ?? null,
  seriesVolume: f.series ? f.seriesVolume : null,
  categoryId: f.category?.id ?? null,
  subcategoryId: f.subcategory?.id ?? null,
  country: f.country,
  publicationYear: f.publicationYear,
  pageCount: f.pageCount,
  isbn: f.isbn,
  deweyNumber: f.deweyNumber,
  tagIds: ids(f.tags),
});

const toPattern = (s: LabelSuggestionResponse): LabelPattern => ({
  existing: s.existing,
  text: s.text,
  parts: s.parts.map((p) => ({
    part: p.part,
    required: p.required,
    editable: p.editable,
    value: p.value,
    derived: [...new Set([p.base, ...p.alternatives].filter((v) => v !== null))],
    suggestions: p.malaga.map((m) => ({
      id: m.code,
      label: m.code,
      detail: [m.entry, m.qualifier].filter(Boolean).join(', ') || undefined,
    })),
  })),
});

/**
 * Catálogo de libros de la institución de la cuenta: lo compartido por la
 * organización más lo propio de la institución (`scope=ALL`).
 */
@Injectable({ providedIn: 'root' })
export class BookService {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);

  async list(params: BookListParams): Promise<Page<BookListItem>> {
    let query = this.query({
      libraryId: params.libraryId,
      stocked: params.stocked || undefined,
      search: params.search,
      contributorId: params.authorId,
      publisherId: params.publisherId,
      collectionId: params.collectionId,
      seriesId: params.seriesId,
      categoryId: params.categoryId,
      subcategoryId: params.subcategoryId,
      active: true,
      ...pageParams(params),
    });
    const sorts =
      params.sortBy === 'title' ? SORT_FIELDS.title : [...SORT_FIELDS[params.sortBy], 'title'];
    for (const field of sorts) query = query.append('sort', `${field},${params.sortDir}`);

    const page = await this.get<PagedModel<BookResponse>>('books', query);
    return toPage(page, toListItem);
  }

  /**
   * Un libro del catálogo, con los mismos datos que en la lista. Fuera de la
   * lista SpringLMS no cuenta los ejemplares (`copies` queda en `null`): para
   * eso, `stock`.
   */
  async detail(bookId: number): Promise<BookListItem> {
    return toListItem(await this.get<BookResponse>(`books/${bookId}`, new HttpParams()));
  }

  /** Ejemplares del libro en la biblioteca: todos, prestados, dañados y con el tejuelo desactualizado. */
  async stock(bookId: number, library: Library): Promise<BookStock> {
    const c = await firstValueFrom(
      this.http.get<CopyCount>(`/api/libraries/${library.id}/books/${bookId}/stock`),
    );
    // `total` cuenta los disponibles y los prestados; `available`, los que se
    // pueden prestar (sin los dañados).
    return {
      copies: c.total,
      loaned: c.total - c.available - c.damaged,
      damaged: c.damaged,
      outdatedLabels: c.outdatedLabels,
    };
  }

  /** Un libro para editarlo; `shared` si es del catálogo compartido (no se puede). */
  async editable(bookId: number): Promise<{ form: BookForm; shared: boolean }> {
    const book = await this.get<BookResponse>(`books/${bookId}`, new HttpParams());
    return { form: toForm(book), shared: book.institutionId === null };
  }

  /** Crea un libro propio de la institución; da su id. */
  async create(form: BookForm): Promise<number> {
    const book = await firstValueFrom(
      this.http.post<BookResponse>(
        `/api/institutions/${this.session.institutionId()}/books`,
        toRequest(form),
      ),
    );
    return book.id;
  }

  /** Guarda todos los datos del libro (solo los propios de la institución). */
  async update(bookId: number, form: BookForm): Promise<void> {
    await firstValueFrom(
      this.http.put(
        `/api/institutions/${this.session.institutionId()}/books/${bookId}`,
        toRequest(form),
      ),
    );
  }

  /** El patrón de tejuelo del libro en la biblioteca o, si no tiene, el que tendría. */
  async labelPattern(bookId: number, library: Library): Promise<LabelPattern> {
    return toPattern(
      await firstValueFrom(
        this.http.get<LabelSuggestionResponse>(
          `/api/libraries/${library.id}/books/${bookId}/label-suggestion`,
        ),
      ),
    );
  }

  /**
   * Crea el patrón de tejuelo del libro en la biblioteca o, si ya tiene (`reason`
   * dice por qué cambia; solo bibliotecarios), lo cambia.
   */
  async saveLabel(
    bookId: number,
    library: Library,
    parts: Partial<Record<LabelPart, string>>,
    reason: string | null,
  ): Promise<void> {
    const url = `/api/libraries/${library.id}/books/${bookId}/label`;
    await firstValueFrom(
      reason === null
        ? this.http.post(url, { parts })
        : this.http.put(url, { parts, changeReason: reason }),
    );
  }

  /**
   * Ejemplares del libro en la biblioteca, por número: los mismos que cuenta `copies`
   * en la lista, porque SpringLMS da por defecto los que siguen en el inventario.
   */
  async copies({ bookId, library, ...page }: BookCopyParams): Promise<Page<BookCopy>> {
    const model = await firstValueFrom(
      this.http.get<PagedModel<BookCopyResponse>>(`/api/libraries/${library.id}/copies`, {
        params: this.query({ bookId, ...pageParams(page), sort: 'iteration,asc' }),
      }),
    );
    return toPage(model, (c): BookCopy => ({
      ...toCopy(c),
      libraryName: library.name,
      shelfId: c.shelfId,
      shelfName: c.shelfName,
    }));
  }

  /**
   * Da de alta ejemplares del libro en la biblioteca, como un ingreso de stock.
   * Usan el patrón de tejuelo del libro en la biblioteca y, si aún no tiene,
   * SpringLMS lo crea con `labelParts` (las que falten, según el esquema de la
   * biblioteca).
   */
  async addCopies(
    bookId: number,
    entry: CopyEntry,
    library: Library,
    labelParts: Partial<Record<LabelPart, string>> = {},
  ): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/libraries/${library.id}/stock-entries`, {
        reason: entry.reason,
        items: [{ bookId, quantity: entry.quantity, shelfId: entry.shelfId, labelParts }],
      }),
    );
  }

  /** Cifras del catálogo en la biblioteca. */
  async stats(library: Library): Promise<CatalogStats> {
    const {
      books,
      copies: { total, ...copies },
    } = await this.get<StockSummary>('books/stock', this.query({ libraryId: library.id }));
    return { books, copies: total, ...copies };
  }

  /** El tejuelo que comparten los ejemplares del libro en la biblioteca; `null` si aún no tiene. */
  async labelCode(bookId: number, library: Library): Promise<string | null> {
    try {
      const label = await firstValueFrom(
        this.http.get<{ code: string }>(`/api/libraries/${library.id}/books/${bookId}/label`),
      );
      return label.code;
    } catch (error) {
      if (error instanceof HttpErrorResponse && error.status === 404) return null;
      throw error;
    }
  }

  async searchAuthors(search: string): Promise<Option[]> {
    const page = await this.get<PagedModel<AuthorResponse>>(
      'authors',
      this.query({ search, size: OPTIONS_LIMIT })
        .append('sort', 'lastName,asc')
        .append('sort', 'firstName,asc'),
    );
    return page.content.map((a) => ({ id: a.id, label: fullName(a) }));
  }

  async searchTags(search: string): Promise<Option[]> {
    return toOptions(
      await this.get('tags', this.query({ search, size: OPTIONS_LIMIT, sort: 'name,asc' })),
    );
  }

  async searchPublishers(search: string): Promise<Option[]> {
    return toOptions(
      await this.get('publishers', this.query({ search, size: OPTIONS_LIMIT, sort: 'name,asc' })),
    );
  }

  /** Series de un autor. */
  async searchSeries(search: string, authorId: number): Promise<Option[]> {
    return toOptions(
      await this.get(
        `authors/${authorId}/series`,
        this.query({ search, size: OPTIONS_LIMIT, sort: 'name,asc' }),
      ),
    );
  }

  /** Colecciones de una editorial. */
  async collections(publisherId: number): Promise<Option[]> {
    return toOptions(
      await this.get(
        `publishers/${publisherId}/collections`,
        this.query({ size: ALL_LIMIT, sort: 'name,asc' }),
      ),
    );
  }

  async categories(): Promise<Option[]> {
    return toOptions(
      await this.get('categories', this.query({ size: ALL_LIMIT, sort: 'name,asc' })),
    );
  }

  /** Subcategorías de una categoría. */
  async subcategories(categoryId: number): Promise<Option[]> {
    return toOptions(
      await this.get(
        `categories/${categoryId}/subcategories`,
        this.query({ size: ALL_LIMIT, sort: 'name,asc' }),
      ),
    );
  }

  /** Crea un autor (escritor, ilustrador...) propio de la institución. */
  async createAuthor(author: { firstName: string; lastName: string | null }): Promise<Option> {
    return authorOption(await this.post<AuthorResponse>('authors', author));
  }

  async createTag(name: string): Promise<Option> {
    return toNamedOption(await this.post<Named>('tags', { name }));
  }

  async createPublisher(name: string): Promise<Option> {
    return toNamedOption(await this.post<Named>('publishers', { name }));
  }

  /** Crea una colección de la editorial. */
  async createCollection(publisherId: number, name: string): Promise<Option> {
    return toNamedOption(await this.post<Named>(`publishers/${publisherId}/collections`, { name }));
  }

  async createCategory(name: string, code: string): Promise<Option> {
    return toNamedOption(await this.post<Named>('categories', { name, code }));
  }

  /** Crea una subcategoría de la categoría. */
  async createSubcategory(categoryId: number, name: string, code: string): Promise<Option> {
    return toNamedOption(
      await this.post<Named>(`categories/${categoryId}/subcategories`, { name, code }),
    );
  }

  /** Crea una serie del autor. */
  async createSeries(authorId: number, name: string): Promise<Option> {
    return toNamedOption(await this.post<Named>(`authors/${authorId}/series`, { name }));
  }

  /** POST bajo `/api/institutions/{id}/`, la institución de la cuenta. */
  private post<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(
      this.http.post<T>(`/api/institutions/${this.session.institutionId()}/${path}`, body),
    );
  }

  /** GET bajo `/api/institutions/{id}/`, la institución de la cuenta. */
  private get<T>(path: string, params: HttpParams): Promise<T> {
    return firstValueFrom(
      this.http.get<T>(`/api/institutions/${this.session.institutionId()}/${path}`, { params }),
    );
  }

  /** Parámetros de consulta sin los vacíos. */
  private query(values: Record<string, string | number | boolean | undefined>) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(values)) {
      if (value !== undefined && value !== '') params = params.set(key, value);
    }
    return params;
  }
}
