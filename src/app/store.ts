import { combineReducers, legacy_createStore as createStore } from 'redux';

import type { ItemCategory } from '@/shared/types/items';

export type AdsListLayout = 'list' | 'grid';
export type AdsListSort = 'newest' | 'oldest' | 'titleAsc' | 'titleDesc';

type AdsListUiState = {
  layout: AdsListLayout;
  page: number;
  pageSize: number;
  searchQuery: string;
  selectedCategories: ItemCategory[];
  showNeedsRevisionOnly: boolean;
  sortBy: AdsListSort;
};

const SET_ADS_LIST_LAYOUT = 'adsListUi/setLayout' as const;
const SET_ADS_LIST_PAGE = 'adsListUi/setPage' as const;
const SET_ADS_LIST_SEARCH_QUERY = 'adsListUi/setSearchQuery' as const;
const TOGGLE_ADS_LIST_CATEGORY = 'adsListUi/toggleCategory' as const;
const SET_ADS_LIST_NEEDS_REVISION = 'adsListUi/setNeedsRevision' as const;
const SET_ADS_LIST_SORT = 'adsListUi/setSort' as const;
const RESET_ADS_LIST_FILTERS = 'adsListUi/resetFilters' as const;

type AdsListUiAction =
  | {
      type: typeof SET_ADS_LIST_LAYOUT;
      payload: AdsListLayout;
    }
  | {
      type: typeof SET_ADS_LIST_PAGE;
      payload: number;
    }
  | {
      type: typeof SET_ADS_LIST_SEARCH_QUERY;
      payload: string;
    }
  | {
      type: typeof TOGGLE_ADS_LIST_CATEGORY;
      payload: ItemCategory;
    }
  | {
      type: typeof SET_ADS_LIST_NEEDS_REVISION;
      payload: boolean;
    }
  | {
      type: typeof SET_ADS_LIST_SORT;
      payload: AdsListSort;
    }
  | {
      type: typeof RESET_ADS_LIST_FILTERS;
    };

const initialAdsListUiState: AdsListUiState = {
  layout: 'grid',
  page: 1,
  pageSize: 10,
  searchQuery: '',
  selectedCategories: [],
  showNeedsRevisionOnly: false,
  sortBy: 'newest',
};

const adsListUiReducer = (
  state: AdsListUiState = initialAdsListUiState,
  action: AdsListUiAction,
): AdsListUiState => {
  switch (action.type) {
    case SET_ADS_LIST_LAYOUT:
      return {
        ...state,
        layout: action.payload,
      };

    case SET_ADS_LIST_PAGE:
      return {
        ...state,
        page: Math.max(1, action.payload),
      };

    case SET_ADS_LIST_SEARCH_QUERY:
      return {
        ...state,
        searchQuery: action.payload,
        page: 1,
      };

    case TOGGLE_ADS_LIST_CATEGORY:
      return {
        ...state,
        selectedCategories: state.selectedCategories.includes(action.payload)
          ? state.selectedCategories.filter((category) => category !== action.payload)
          : [...state.selectedCategories, action.payload],
        page: 1,
      };

    case SET_ADS_LIST_NEEDS_REVISION:
      return {
        ...state,
        showNeedsRevisionOnly: action.payload,
        page: 1,
      };

    case SET_ADS_LIST_SORT:
      return {
        ...state,
        sortBy: action.payload,
        page: 1,
      };

    case RESET_ADS_LIST_FILTERS:
      return {
        ...state,
        page: 1,
        searchQuery: '',
        selectedCategories: [],
        showNeedsRevisionOnly: false,
        sortBy: initialAdsListUiState.sortBy,
      };

    default:
      return state;
  }
};

const rootReducer = combineReducers({
  adsListUi: adsListUiReducer,
});

export const store = createStore(rootReducer);

export type RootState = ReturnType<typeof rootReducer>;
export type AppDispatch = typeof store.dispatch;

export const adsListUiActions = {
  setLayout: (payload: AdsListLayout): AdsListUiAction => ({
    type: SET_ADS_LIST_LAYOUT,
    payload,
  }),
  setPage: (payload: number): AdsListUiAction => ({
    type: SET_ADS_LIST_PAGE,
    payload,
  }),
  setSearchQuery: (payload: string): AdsListUiAction => ({
    type: SET_ADS_LIST_SEARCH_QUERY,
    payload,
  }),
  toggleCategory: (payload: ItemCategory): AdsListUiAction => ({
    type: TOGGLE_ADS_LIST_CATEGORY,
    payload,
  }),
  setNeedsRevisionOnly: (payload: boolean): AdsListUiAction => ({
    type: SET_ADS_LIST_NEEDS_REVISION,
    payload,
  }),
  setSortBy: (payload: AdsListSort): AdsListUiAction => ({
    type: SET_ADS_LIST_SORT,
    payload,
  }),
  resetFilters: (): AdsListUiAction => ({
    type: RESET_ADS_LIST_FILTERS,
  }),
};
