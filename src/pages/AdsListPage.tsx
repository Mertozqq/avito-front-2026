import { useQuery } from '@tanstack/react-query';
import { useDeferredValue, useEffect } from 'react';
import { Link } from 'react-router-dom';

import type { AdsListSort } from '@/app/store';
import { adsListUiActions } from '@/app/store';
import { useAppDispatch, useAppSelector } from '@/app/store-hooks';
import { getItems } from '@/shared/api/items';
import { HeaderSimple } from '@/shared/ui/Header';
import type {
  AutoItemParams,
  ElectronicsItemParams,
  GetItemsParams,
  ItemCategory,
  ItemPreview,
  RealEstateItemParams,
  SortColumn,
  SortDirection,
} from '@/shared/types/items';
import itemsData from '../../server/data/items.json';

import classes from './AdsListPage.module.css';

const categoryLabels: Record<ItemCategory, string> = {
  auto: 'Авто',
  electronics: 'Электроника',
  real_estate: 'Недвижимость',
};

const sortOptions: Array<{ value: AdsListSort; label: string }> = [
  { value: 'newest', label: 'По новизне (сначала новые)' },
  { value: 'oldest', label: 'По новизне (сначала старые)' },
  { value: 'titleAsc', label: 'По названию (А-Я)' },
  { value: 'titleDesc', label: 'По названию (Я-А)' },
];

const categoryOptions: ItemCategory[] = ['auto', 'electronics', 'real_estate'];

type CatalogItem =
  | {
      id: number;
      category: 'auto';
      title: string;
      description?: string;
      price: number | null;
      createdAt: string;
      updatedAt: string;
      params: AutoItemParams;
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
    };

const catalogItems = itemsData as CatalogItem[];

const getSortParams = (
  sortBy: AdsListSort,
): { sortColumn: SortColumn; sortDirection: SortDirection } => {
  switch (sortBy) {
    case 'oldest':
      return { sortColumn: 'createdAt', sortDirection: 'asc' };
    case 'titleAsc':
      return { sortColumn: 'title', sortDirection: 'asc' };
    case 'titleDesc':
      return { sortColumn: 'title', sortDirection: 'desc' };
    case 'newest':
    default:
      return { sortColumn: 'createdAt', sortDirection: 'desc' };
  }
};

const formatPrice = (price: number | null) => {
  if (price === null) {
    return 'Цена не указана';
  }

  return `${new Intl.NumberFormat('ru-RU').format(price)} ₽`;
};

const buildPagination = (totalPages: number) => {
  return Array.from({ length: totalPages }, (_, index) => index + 1);
};

const doesItemNeedRevision = (item: CatalogItem) => {
  if (!item.description?.trim()) {
    return true;
  }

  if (item.category === 'auto') {
    return !(
      item.params.brand &&
      item.params.model &&
      item.params.yearOfManufacture &&
      item.params.transmission &&
      item.params.mileage &&
      item.params.enginePower
    );
  }

  if (item.category === 'real_estate') {
    return !(
      item.params.type &&
      item.params.address &&
      item.params.area &&
      item.params.floor
    );
  }

  return !(
    item.params.type &&
    item.params.brand &&
    item.params.model &&
    item.params.condition &&
    item.params.color
  );
};

const getVisibleCatalogItems = (params: GetItemsParams) => {
  const q = params.q?.toLowerCase() ?? '';
  const limit = params.limit ?? 10;
  const skip = params.skip ?? 0;

  return catalogItems
    .filter((item) => {
      return (
        item.title.toLowerCase().includes(q) &&
        (!params.needsRevision || doesItemNeedRevision(item)) &&
        (!params.categories?.length ||
          params.categories.some((category) => item.category === category))
      );
    })
    .toSorted((item1, item2) => {
      let comparisonValue = 0;

      if (!params.sortDirection) return comparisonValue;

      if (params.sortColumn === 'title') {
        comparisonValue = item1.title.localeCompare(item2.title);
      } else if (params.sortColumn === 'createdAt') {
        comparisonValue =
          new Date(item1.createdAt).valueOf() - new Date(item2.createdAt).valueOf();
      }

      return (params.sortDirection === 'desc' ? -1 : 1) * comparisonValue;
    })
    .slice(skip, skip + limit);
};

const AdCard = ({
  item,
  itemId,
  layout,
}: {
  item: ItemPreview;
  itemId: number;
  layout: 'list' | 'grid';
}) => {
  const isList = layout === 'list';

  return (
    <Link
      to={`/ads/${itemId}`}
      className={isList ? classes.listCardLink : classes.cardLink}
    >
      <article className={isList ? classes.listCard : classes.card}>
        <div className={classes.cardMedia}>
          <div className={classes.imagePlaceholder} aria-hidden="true">
            <div className={classes.imageFrame}>
              <span className={classes.imageSun} />
              <span className={classes.imageMountainLeft} />
              <span className={classes.imageMountainRight} />
            </div>
          </div>
        </div>

        <div className={classes.cardBody}>
          <span className={classes.categoryBadge}>{categoryLabels[item.category]}</span>
          <h3 className={classes.cardTitle}>{item.title}</h3>
          <p className={classes.cardPrice}>{formatPrice(item.price)}</p>

          {item.needsRevision ? (
            <span className={classes.revisionBadge}>
              <span className={classes.revisionDot} />
              Требует доработок
            </span>
          ) : null}
        </div>
      </article>
    </Link>
  );
};

export const AdsListPage = () => {
  const dispatch = useAppDispatch();
  const {
    layout,
    page,
    pageSize,
    searchQuery,
    selectedCategories,
    showNeedsRevisionOnly,
    sortBy,
  } = useAppSelector((state) => state.adsListUi);

  const deferredSearchQuery = useDeferredValue(searchQuery.trim());
  const sortParams = getSortParams(sortBy);
  const skip = (page - 1) * pageSize;

  const requestParams: GetItemsParams = {
    limit: pageSize,
    skip,
    q: deferredSearchQuery || undefined,
    categories: selectedCategories.length ? selectedCategories : undefined,
    needsRevision: showNeedsRevisionOnly || undefined,
    sortColumn: sortParams.sortColumn,
    sortDirection: sortParams.sortDirection,
  };

  const itemsQuery = useQuery({
    queryKey: [
      'items',
      {
        page,
        pageSize,
        q: deferredSearchQuery,
        categories: selectedCategories.join(','),
        needsRevision: showNeedsRevisionOnly,
        sortBy,
      },
    ],
    queryFn: () => getItems(requestParams),
    placeholderData: (previousData) => previousData,
  });

  const total = itemsQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const pagination = buildPagination(totalPages);
  const visibleCatalogItems = getVisibleCatalogItems(requestParams);

  useEffect(() => {
    if (page > totalPages) {
      dispatch(adsListUiActions.setPage(totalPages));
    }
  }, [dispatch, page, totalPages]);

  return (
    <main className={classes.page}>
      <section className={classes.content}>
        <HeaderSimple myAdsQuanity={total} />

        <div className={classes.toolbar}>
          <label className={classes.searchField}>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) =>
                dispatch(adsListUiActions.setSearchQuery(event.target.value))
              }
              placeholder="Найти объявление...."
              className={classes.searchInput}
            />
            <span className={classes.searchIcon} aria-hidden="true">
              ⌕
            </span>
          </label>

          <div className={classes.viewToggle} aria-label="Режим отображения">
            <button
              type="button"
              className={layout === 'grid' ? classes.viewButtonActive : classes.viewButton}
              onClick={() => dispatch(adsListUiActions.setLayout('grid'))}
              aria-label="Сетка"
            >
              <span className={classes.gridIcon} aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
            </button>
            <button
              type="button"
              className={layout === 'list' ? classes.viewButtonActive : classes.viewButton}
              onClick={() => dispatch(adsListUiActions.setLayout('list'))}
              aria-label="Список"
            >
              <span className={classes.listIcon} aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>

          <label className={classes.sortField}>
            <select
              value={sortBy}
              onChange={(event) =>
                dispatch(adsListUiActions.setSortBy(event.target.value as AdsListSort))
              }
              className={classes.sortSelect}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className={classes.layout}>
          <aside className={classes.sidebar}>
            <section className={classes.filtersCard}>
              <div className={classes.filtersHeader}>
                <h2 className={classes.filtersTitle}>Фильтры</h2>
              </div>

              <div className={classes.filterSection}>
                <div className={classes.filterSectionHeader}>
                  <span>Категория</span>
                  <span className={classes.filterArrow} aria-hidden="true">
                    ^
                  </span>
                </div>

                <div className={classes.checkboxList}>
                  {categoryOptions.map((category) => (
                    <label key={category} className={classes.checkboxRow}>
                      <input
                        type="checkbox"
                        checked={selectedCategories.includes(category)}
                        onChange={() => dispatch(adsListUiActions.toggleCategory(category))}
                      />
                      <span>{categoryLabels[category]}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className={classes.filterDivider} />

              <label className={classes.switchRow}>
                <span className={classes.switchLabel}>Только требующие доработок</span>
                <span className={classes.switchWrapper}>
                  <input
                    type="checkbox"
                    checked={showNeedsRevisionOnly}
                    onChange={(event) =>
                      dispatch(adsListUiActions.setNeedsRevisionOnly(event.target.checked))
                    }
                    className={classes.switchInput}
                  />
                  <span className={classes.switchTrack} />
                </span>
              </label>
            </section>

            <button
              type="button"
              className={classes.resetButton}
              onClick={() => dispatch(adsListUiActions.resetFilters())}
            >
              Сбросить фильтры
            </button>
          </aside>

          <section className={classes.catalog}>
            {itemsQuery.isError ? (
              <div className={classes.stateCard}>
                Не удалось получить список объявлений. Убедись, что backend запущен.
              </div>
            ) : null}

            {itemsQuery.data && itemsQuery.data.items.length === 0 ? (
              <div className={classes.stateCard}>
                По текущим фильтрам ничего не найдено. Попробуй изменить поиск или
                сбросить фильтры.
              </div>
            ) : null}

            {itemsQuery.isPending && !itemsQuery.data ? (
              <div className={layout === 'grid' ? classes.grid : classes.list}>
                {Array.from({ length: pageSize }).map((_, index) => (
                  <div key={index} className={classes.skeletonCard} />
                ))}
              </div>
            ) : null}

            {itemsQuery.data && itemsQuery.data.items.length > 0 ? (
              <>
                <div className={layout === 'grid' ? classes.grid : classes.list}>
                  {itemsQuery.data.items.map((item, index) => (
                    <AdCard
                      key={`${item.title}-${skip + index}`}
                      item={item}
                      itemId={visibleCatalogItems[index]?.id ?? skip + index + 1}
                      layout={layout}
                    />
                  ))}
                </div>

                <div className={classes.pagination}>
                  <button
                    type="button"
                    className={classes.paginationButton}
                    onClick={() => dispatch(adsListUiActions.setPage(page - 1))}
                    disabled={page === 1}
                    aria-label="Предыдущая страница"
                  >
                    ‹
                  </button>

                  {pagination.map((paginationPage) => (
                    <button
                      key={paginationPage}
                      type="button"
                      className={
                        paginationPage === page
                          ? classes.paginationButtonActive
                          : classes.paginationButton
                      }
                      onClick={() => dispatch(adsListUiActions.setPage(paginationPage))}
                    >
                      {paginationPage}
                    </button>
                  ))}

                  <button
                    type="button"
                    className={classes.paginationButton}
                    onClick={() => dispatch(adsListUiActions.setPage(page + 1))}
                    disabled={page === totalPages}
                    aria-label="Следующая страница"
                  >
                    ›
                  </button>
                </div>
              </>
            ) : null}
          </section>
        </div>
      </section>
    </main>
  );
};
