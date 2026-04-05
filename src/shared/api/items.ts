import { httpClient } from '@/shared/api/http';
import type {
  GetItemsParams,
  GetItemsResponse,
  Item,
  UpdateItemPayload,
  UpdateItemResponse,
} from '@/shared/types/items';

const buildItemsQueryParams = (params: GetItemsParams = {}) => {
  const searchParams = new URLSearchParams();

  if (params.q) searchParams.set('q', params.q);
  if (typeof params.limit === 'number') {
    searchParams.set('limit', String(params.limit));
  }
  if (typeof params.skip === 'number') {
    searchParams.set('skip', String(params.skip));
  }
  if (params.needsRevision) {
    searchParams.set('needsRevision', 'true');
  }
  if (params.categories?.length) {
    searchParams.set('categories', params.categories.join(','));
  }
  if (params.sortColumn) {
    searchParams.set('sortColumn', params.sortColumn);
  }
  if (params.sortDirection) {
    searchParams.set('sortDirection', params.sortDirection);
  }

  return searchParams;
};

export const getItems = async (params?: GetItemsParams): Promise<GetItemsResponse> => {
  const response = await httpClient.get<GetItemsResponse>('/items', {
    params: buildItemsQueryParams(params),
  });

  return response.data;
};

export const getItemById = async (id: number): Promise<Item> => {
  const response = await httpClient.get<Item>(`/items/${id}`);

  return response.data;
};

export const updateItem = async (
  id: number,
  payload: UpdateItemPayload,
): Promise<UpdateItemResponse> => {
  const response = await httpClient.put<UpdateItemResponse>(`/items/${id}`, payload);

  return response.data;
};
