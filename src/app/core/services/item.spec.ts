import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Item } from './item';
import { environment } from '../../../environments/environment';
import { ItemCategory } from '../enums/item-category.enum';
import { ItemStatus } from '../enums/item-status.enum';
import { ItemHandoverMethod } from '../enums/item-handover-method.enum';
import { ItemAvailability } from '../enums/item-availability.enum';
import type { ItemDetail, ItemSummary } from '../interfaces/item.interface';

describe('Item', () => {
  let service: Item;
  let httpMock: HttpTestingController;

  const mockSummary: ItemSummary = {
    id: '1',
    lenderId: 'lender-1',
    title: 'Drill',
    description: 'A drill',
    category: ItemCategory.PowerTools,
    pricePerDayCzk: 100,
    status: ItemStatus.Available,
    handoverMethod: ItemHandoverMethod.BoxFitting,
    location: 'Brno-střed',
    photoUrl: null,
    availability: ItemAvailability.Available,
    dueAt: null,
    ratingAverage: null,
    ratingCount: 0,
  };

  const mockDetail: ItemDetail = {
    ...mockSummary,
    photos: [],
    rating: { average: null, count: 0 },
    reviews: [],
    pickupAddress: null,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(Item);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('search() GETs /items with query params', () => {
    service
      .search({ q: 'drill', category: [ItemCategory.PowerTools], minPrice: 50, limit: 10 })
      .subscribe((res) => {
        expect(res.items).toEqual([mockSummary]);
        expect(res.total).toBe(1);
      });

    const req = httpMock.expectOne(
      (r) => r.url === `${environment.apiUrl}/items` && r.params.get('q') === 'drill',
    );
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('category')).toBe('power_tools');
    expect(req.request.params.get('minPrice')).toBe('50');
    expect(req.request.params.get('limit')).toBe('10');
    req.flush({ items: [mockSummary], total: 1 });
  });

  it('search() sends one category param per selected category', () => {
    service.search({ category: [ItemCategory.PowerTools, ItemCategory.Garden] }).subscribe();

    const req = httpMock.expectOne((r) => r.url === `${environment.apiUrl}/items`);
    expect(req.request.params.getAll('category')).toEqual(['power_tools', 'garden']);
    req.flush({ items: [], total: 0 });
  });

  it('search() GETs /items with no params when none given', () => {
    service.search().subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items`);
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], total: 0 });
  });

  it('getById() GETs /items/:id', () => {
    service.getById('1').subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/1`);
    expect(req.request.method).toBe('GET');
    req.flush({ item: mockDetail });
  });

  it('getMine() GETs /items/mine', () => {
    service.getMine().subscribe((res) => {
      expect(res.items).toEqual([mockSummary]);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/mine`);
    expect(req.request.method).toBe('GET');
    req.flush({ items: [mockSummary] });
  });

  it('create() POSTs to /items', () => {
    const body = {
      title: 'Drill',
      description: 'A drill',
      category: ItemCategory.PowerTools,
      pricePerDayCzk: 100,
      handoverMethod: ItemHandoverMethod.BoxFitting,
      location: 'Brno-střed',
    };
    service.create(body).subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush({ item: mockDetail });
  });

  it('update() PATCHes /items/:id', () => {
    service.update('1', { pricePerDayCzk: 150 }).subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/1`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ pricePerDayCzk: 150 });
    req.flush({ item: mockDetail });
  });

  it('retire() DELETEs /items/:id', () => {
    service.retire('1').subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ item: mockDetail });
  });

  it('uploadPhoto() POSTs multipart form data to /items/:id/photos', () => {
    const file = new File(['fake-bytes'], 'drill.jpg', { type: 'image/jpeg' });
    service.uploadPhoto('1', file).subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/1/photos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBeInstanceOf(FormData);
    expect((req.request.body as FormData).get('photo')).toBe(file);
    req.flush({ item: mockDetail });
  });

  it('deletePhoto() DELETEs /items/:id/photos/:photoId', () => {
    service.deletePhoto('1', 'photo-1').subscribe((res) => {
      expect(res.item).toEqual(mockDetail);
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/items/1/photos/photo-1`);
    expect(req.request.method).toBe('DELETE');
    req.flush({ item: mockDetail });
  });

  it('pause() POSTs to /items/:id/pause', () => {
    service.pause('1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/1/pause`);
    expect(req.request.method).toBe('POST');
    req.flush({ item: {} });
  });

  it('resume() POSTs to /items/:id/resume', () => {
    service.resume('1').subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/items/1/resume`);
    expect(req.request.method).toBe('POST');
    req.flush({ item: {} });
  });
});
