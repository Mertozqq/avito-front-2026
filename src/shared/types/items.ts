export type ItemCategory = 'auto' | 'real_estate' | 'electronics';
export type SortColumn = 'title' | 'createdAt';
export type SortDirection = 'asc' | 'desc';

export type AutoItemParams = {
  brand?: string;
  model?: string;
  yearOfManufacture?: number;
  transmission?: 'automatic' | 'manual';
  mileage?: number;
  enginePower?: number;
};

export type RealEstateItemParams = {
  type?: 'flat' | 'house' | 'room';
  address?: string;
  area?: number;
  floor?: number;
};

export type ElectronicsItemParams = {
  type?: 'phone' | 'laptop' | 'misc';
  brand?: string;
  model?: string;
  condition?: 'new' | 'used';
  color?: string;
};

export type Item =
  | {
      id: number;
      category: 'auto';
      title: string;
      description?: string;
      price: number | null;
      createdAt: string;
      updatedAt: string;
      params: AutoItemParams;
      needsRevision: boolean;
    }
  | {
      id: number;
      category: 'real_estate';
      title: string;
      description?: string;
      price: number | null;
      createdAt: string;
      updatedAt: string;
      params: RealEstateItemParams;
      needsRevision: boolean;
    }
  | {
      id: number;
      category: 'electronics';
      title: string;
      description?: string;
      price: number | null;
      createdAt: string;
      updatedAt: string;
      params: ElectronicsItemParams;
      needsRevision: boolean;
    };

export type ItemPreview = {
  category: ItemCategory;
  title: string;
  price: number | null;
  needsRevision: boolean;
};

export type GetItemsResponse = {
  items: ItemPreview[];
  total: number;
};

export type GetItemsParams = {
  q?: string;
  limit?: number;
  skip?: number;
  needsRevision?: boolean;
  categories?: ItemCategory[];
  sortColumn?: SortColumn;
  sortDirection?: SortDirection;
};

export type UpdateItemPayload = {
  category: ItemCategory;
  title: string;
  description?: string;
  price: number;
  params: AutoItemParams | RealEstateItemParams | ElectronicsItemParams;
};

export type UpdateItemResponse = {
  success: boolean;
};
