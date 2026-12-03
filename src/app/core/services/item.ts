import { Service, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  ItemDetailResponse,
  ItemListResponse,
  ItemSearchParams,
  ItemSearchResponse,
  CreateItemBody,
  UpdateItemBody,
} from '../interfaces/item.interface';

@Service()
export class Item {
  private http = inject(HttpClient);

  search(params: ItemSearchParams = {}): Observable<ItemSearchResponse> {
    let httpParams = new HttpParams();
    if (params.q) httpParams = httpParams.set('q', params.q);
    if (params.category) {
      for (const category of params.category) {
        httpParams = httpParams.append('category', category);
      }
    }
    if (params.minPrice !== undefined) httpParams = httpParams.set('minPrice', params.minPrice);
    if (params.maxPrice !== undefined) httpParams = httpParams.set('maxPrice', params.maxPrice);
    if (params.limit !== undefined) httpParams = httpParams.set('limit', params.limit);
    if (params.offset !== undefined) httpParams = httpParams.set('offset', params.offset);

    return this.http.get<ItemSearchResponse>(`${environment.apiUrl}/items`, { params: httpParams });
  }

  getById(id: string): Observable<ItemDetailResponse> {
    return this.http.get<ItemDetailResponse>(`${environment.apiUrl}/items/${id}`);
  }

  getMine(): Observable<ItemListResponse> {
    return this.http.get<ItemListResponse>(`${environment.apiUrl}/items/mine`);
  }

  create(body: CreateItemBody): Observable<ItemDetailResponse> {
    return this.http.post<ItemDetailResponse>(`${environment.apiUrl}/items`, body);
  }

  update(id: string, body: UpdateItemBody): Observable<ItemDetailResponse> {
    return this.http.patch<ItemDetailResponse>(`${environment.apiUrl}/items/${id}`, body);
  }

  retire(id: string): Observable<ItemDetailResponse> {
    return this.http.delete<ItemDetailResponse>(`${environment.apiUrl}/items/${id}`);
  }

  pause(id: string): Observable<ItemDetailResponse> {
    return this.http.post<ItemDetailResponse>(`${environment.apiUrl}/items/${id}/pause`, {});
  }

  resume(id: string): Observable<ItemDetailResponse> {
    return this.http.post<ItemDetailResponse>(`${environment.apiUrl}/items/${id}/resume`, {});
  }

  uploadPhoto(id: string, file: File): Observable<ItemDetailResponse> {
    const formData = new FormData();
    formData.append('photo', file);
    return this.http.post<ItemDetailResponse>(`${environment.apiUrl}/items/${id}/photos`, formData);
  }

  deletePhoto(id: string, photoId: string): Observable<ItemDetailResponse> {
    return this.http.delete<ItemDetailResponse>(
      `${environment.apiUrl}/items/${id}/photos/${photoId}`,
    );
  }
}
