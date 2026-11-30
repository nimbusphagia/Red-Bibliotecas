import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/auth/session';
import type { Option, Page } from '../../../shared/models';
import type { Library } from '../working-library';
import {
  fullName,
  type BookCopy,
  type BookListItem,
  type BookListParams,
  type BookSort,
  type CatalogStats,
  type Contributor,
  type CopyEntry,
  type CopyStatus,
  type LabelState,
  type Shelf,
} from './book';

/** Página de Spring Data (`PagedModel`). */
interface PagedModel<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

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

interface CopyResponse {
  id: number;
  copyNumber: number;
  shelfId: number;
  shelfName: string;
  status: CopyStatus;
  damagedAt: string | null;
  label: { state: LabelState; text: string | null; placedText: string | null };
}

interface ShelfResponse {
  id: number;
  name: string;
  defaultShelf: boolean;
}

/** Los que cuenta `copies` en la lista: los que conservan su número. */
const HELD: CopyStatus[] = ['AVAILABLE', 'ON_LOAN'];

const OPTIONS_LIMIT = 20;
/** Lo bastante para traer de una vez las listas cortas (categorías, colecciones...). */
const ALL_LIMIT = 200;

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
  publisherName: b.publisher?.name ?? null,
  collection: b.collection && {
    id: b.collection.id,
    name: b.collection.name,
    volume: b.collectionVolume,
  },
  series: b.series && { id: b.series.id, name: b.series.name, volume: b.seriesVolume },
  category: b.category?.name ?? null,
  subcategory: b.subcategory?.name ?? null,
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
      search: params.search,
      contributorId: params.authorId,
      publisherId: params.publisherId,
      collectionId: params.collectionId,
      seriesId: params.seriesId,
      categoryId: params.categoryId,
      subcategoryId: params.subcategoryId,
      active: true,
      page: Math.floor(params.offset / params.limit),
      size: params.limit,
    });
    const sorts =
      params.sortBy === 'title' ? SORT_FIELDS.title : [...SORT_FIELDS[params.sortBy], 'title'];
    for (const field of sorts) query = query.append('sort', `${field},${params.sortDir}`);

    const page = await this.get<PagedModel<BookResponse>>('books', query);
    return { items: page.content.map(toListItem), total: page.page.totalElements };
  }

  /**
   * Un libro del catálogo, con los mismos datos que en la lista. Fuera de la
   * lista SpringLMS no cuenta los ejemplares (`copies` queda en `null`).
   */
  async detail(bookId: number): Promise<BookListItem> {
    return toListItem(await this.get<BookResponse>(`books/${bookId}`, new HttpParams()));
  }

  /** Ejemplares del libro en la biblioteca, los mismos que cuenta `copies` en la lista. */
  async copies(bookId: number, library: Library): Promise<BookCopy[]> {
    const page = await firstValueFrom(
      this.http.get<PagedModel<CopyResponse>>(`/api/libraries/${library.id}/copies`, {
        params: this.query({ bookId, size: ALL_LIMIT, sort: 'iteration,asc' }),
      }),
    );
    return page.content
      .filter((c) => HELD.includes(c.status))
      .map((c): BookCopy => ({
        id: c.id,
        copyNumber: c.copyNumber,
        libraryName: library.name,
        shelfId: c.shelfId,
        shelfName: c.shelfName,
        status: c.status,
        damaged: c.damagedAt !== null,
        label: { state: c.label.state, text: c.label.text, placedText: c.label.placedText },
      }));
  }

  /** Estantes de la biblioteca; `default`, donde van los ejemplares si no se dice otro. */
  async shelves(library: Library): Promise<Shelf[]> {
    const shelves = await firstValueFrom(
      this.http.get<ShelfResponse[]>(`/api/libraries/${library.id}/shelves`),
    );
    return shelves.map((s) => ({ id: s.id, name: s.name, default: s.defaultShelf }));
  }

  /**
   * Da de alta ejemplares del libro en la biblioteca, como un ingreso de stock.
   * Con `labelParts` vacío usan el patrón de tejuelo del libro en la biblioteca
   * y, si aún no tiene, SpringLMS lo crea según el esquema de la biblioteca.
   */
  async addCopies(bookId: number, entry: CopyEntry, library: Library): Promise<void> {
    await firstValueFrom(
      this.http.post(`/api/libraries/${library.id}/stock-entries`, {
        reason: entry.reason,
        items: [{ bookId, quantity: entry.quantity, shelfId: entry.shelfId, labelParts: {} }],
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

  /** GET bajo `/api/institutions/{id}/`, la institución de la cuenta. */
  private get<T>(path: string, params: HttpParams): Promise<T> {
    return firstValueFrom(
      this.http.get<T>(`/api/institutions/${this.institutionId()}/${path}`, { params }),
    );
  }

  private institutionId(): number {
    const institutionId = this.session.account()?.institutionId;
    if (institutionId == null) throw new Error('La cuenta no pertenece a una institución');
    return institutionId;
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
