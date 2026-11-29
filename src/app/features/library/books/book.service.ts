import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Session } from '../../../core/auth/session';
import type { Option, Page } from '../../../shared/models';
import {
  catalogName,
  type BookCopy,
  type BookDetail,
  type BookListItem,
  type BookListParams,
  type BookSort,
  type CopyStatus,
  type LabelState,
} from './book';

/** Página de Spring Data (`PagedModel`). */
interface PagedModel<T> {
  content: T[];
  page: { size: number; number: number; totalElements: number; totalPages: number };
}

interface VolumeResponse {
  id: number;
  name: string;
  volume: number | null;
}

interface BookSummaryResponse {
  id: number;
  institutionId: number | null;
  title: string;
  /** Los tres primeros; `contributorCount` dice cuántos hay. */
  contributors: { id: number; name: string; role: string }[];
  contributorCount: number;
  publisherName: string | null;
  collection: VolumeResponse | null;
  series: VolumeResponse | null;
  isbn: string | null;
  /** `null` fuera del catálogo de una institución. */
  copies: { total: number; available: number; damaged: number; outdatedLabels: number } | null;
  active: boolean;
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
  active: boolean;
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

interface LibraryResponse {
  id: number;
  name: string;
}

interface CopyResponse {
  id: number;
  copyNumber: number;
  shelfName: string;
  status: CopyStatus;
  damagedAt: string | null;
  label: { state: LabelState; text: string | null; placedText: string | null };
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

/** «Nombre Apellidos», como los colaboradores de la lista. */
const displayName = (a: AuthorResponse) => [a.firstName, a.lastName].filter(Boolean).join(' ');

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

    const page = await this.get<PagedModel<BookSummaryResponse>>('books', query);
    return {
      items: page.content.map((b) => ({
        id: b.id,
        title: b.title,
        contributors: b.contributors.map((c) => ({ id: c.id, name: c.name })),
        contributorCount: b.contributorCount,
        publisherName: b.publisherName,
        collection: b.collection && { ...b.collection },
        series: b.series && { ...b.series },
        isbn: b.isbn,
        copies: b.copies?.total ?? null,
        damagedCopies: b.copies?.damaged ?? 0,
        outdatedLabels: b.copies?.outdatedLabels ?? 0,
        shared: b.institutionId === null,
        active: b.active,
      })),
      total: page.page.totalElements,
    };
  }

  async detail(bookId: number): Promise<BookDetail> {
    const b = await this.get<BookResponse>(`books/${bookId}`, new HttpParams());
    return {
      id: b.id,
      title: b.title,
      description: b.description || null,
      writers: b.writers.map(displayName),
      illustrators: b.illustrators.map(displayName),
      translators: b.translators.map(displayName),
      editors: b.editors.map(displayName),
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
      shared: b.institutionId === null,
    };
  }

  /**
   * Ejemplares del libro en las bibliotecas de la institución, los mismos que
   * cuenta `copies` en la lista. SpringLMS los da por biblioteca, así que se
   * piden a cada una.
   */
  async copies(bookId: number): Promise<BookCopy[]> {
    const libraries = await firstValueFrom(
      this.http.get<LibraryResponse[]>('/api/libraries', {
        params: { institutionId: this.institutionId() },
      }),
    );
    const perLibrary = await Promise.all(
      libraries.map(async (library) => {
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
            shelfName: c.shelfName,
            status: c.status,
            damaged: c.damagedAt !== null,
            label: { state: c.label.state, text: c.label.text, placedText: c.label.placedText },
          }));
      }),
    );
    return perLibrary.flat();
  }

  async searchAuthors(search: string): Promise<Option[]> {
    const page = await this.get<PagedModel<AuthorResponse>>(
      'authors',
      this.query({ search, size: OPTIONS_LIMIT })
        .append('sort', 'lastName,asc')
        .append('sort', 'firstName,asc'),
    );
    return page.content.map((a) => ({ id: a.id, label: catalogName(a) }));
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
