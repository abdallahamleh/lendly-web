import type { ItemCategory } from '../enums/item-category.enum';
import type { ItemStatus } from '../enums/item-status.enum';
import type { ItemHandoverMethod } from '../enums/item-handover-method.enum';
import type { ItemAvailability } from '../enums/item-availability.enum';

export interface ItemSummary {
  id: string;
  lenderId: string;
  title: string;
  description: string;
  category: ItemCategory;
  pricePerDayCzk: number;
  status: ItemStatus;
  handoverMethod: ItemHandoverMethod;
  location: string;
  photoUrl: string | null;
  availability: ItemAvailability;
  dueAt: string | null;
  // The listing's rating; the average is null while the count is 0.
  ratingAverage: number | null;
  ratingCount: number;
}

export interface ItemReview {
  rating: number;
  comment: string | null;
  // null when the author has no name on their account.
  authorFirstName: string | null;
  createdAt: string;
}

export interface ItemDetail {
  id: string;
  lenderId: string;
  title: string;
  description: string;
  category: ItemCategory;
  pricePerDayCzk: number;
  status: ItemStatus;
  handoverMethod: ItemHandoverMethod;
  location: string;
  photos: { id: string; url: string }[];
  availability: ItemAvailability;
  dueAt: string | null;
  // average is null while count is 0; reviews are the newest 20.
  rating: { average: number | null; count: number };
  reviews: ItemReview[];
  // Lender only (null for everyone else): where the customer picks it up.
  pickupAddress: string | null;
}

export interface ItemSearchResponse {
  items: ItemSummary[];
  total: number;
}

export interface ItemListResponse {
  items: ItemSummary[];
}

export interface ItemDetailResponse {
  item: ItemDetail;
}

export interface ItemSearchParams {
  q?: string;
  category?: ItemCategory[];
  minPrice?: number;
  maxPrice?: number;
  limit?: number;
  offset?: number;
}

export interface CreateItemBody {
  title: string;
  description: string;
  category: ItemCategory;
  pricePerDayCzk: number;
  handoverMethod: ItemHandoverMethod;
  location: string;
  // In-person only; an empty string clears it. Left out for a Z-BOX listing,
  // so a saved address survives a switch to parcel.
  pickupAddress?: string;
}

export interface UpdateItemBody {
  title?: string;
  description?: string;
  category?: ItemCategory;
  pricePerDayCzk?: number;
  handoverMethod?: ItemHandoverMethod;
  location?: string;
  pickupAddress?: string;
}
