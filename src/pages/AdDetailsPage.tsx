import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';

import { getItemById } from '@/shared/api/items';
import type { Item } from '@/shared/types/items';

import classes from './AdDetailsPage.module.css';

const formatPrice = (price: number | null) => {
  if (price === null) {
    return 'Цена не указана';
  }

  return `${new Intl.NumberFormat('ru-RU').format(price)} ₽`;
};

const formatDate = (value: string) => {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const enumLabels = {
  auto: {
    transmission: {
      automatic: 'Автомат',
      manual: 'Механика',
    },
  },
  real_estate: {
    type: {
      flat: 'Квартира',
      house: 'Дом',
      room: 'Комната',
    },
  },
  electronics: {
    type: {
      phone: 'Телефон',
      laptop: 'Ноутбук',
      misc: 'Разное',
    },
    condition: {
      new: 'Новый',
      used: 'Б/у',
    },
  },
} as const;

const getItemSpecs = (item: Item): Array<{ label: string; value: string }> => {
  if (item.category === 'auto') {
    const params = item.params;

    return [
      params.brand ? { label: 'Бренд', value: params.brand } : null,
      params.model ? { label: 'Модель', value: params.model } : null,
      params.yearOfManufacture
        ? { label: 'Год выпуска', value: String(params.yearOfManufacture) }
        : null,
      params.transmission
        ? {
            label: 'Коробка передач',
            value: enumLabels.auto.transmission[params.transmission],
          }
        : null,
      params.mileage ? { label: 'Пробег', value: `${params.mileage} км` } : null,
      params.enginePower
        ? { label: 'Мощность', value: `${params.enginePower} л.с.` }
        : null,
    ].filter(Boolean) as Array<{ label: string; value: string }>;
  }

  if (item.category === 'real_estate') {
    const params = item.params;

    return [
      params.type
        ? {
            label: 'Тип',
            value: enumLabels.real_estate.type[params.type],
          }
        : null,
      params.address ? { label: 'Адрес', value: params.address } : null,
      params.area ? { label: 'Площадь', value: `${params.area} м²` } : null,
      params.floor ? { label: 'Этаж', value: String(params.floor) } : null,
    ].filter(Boolean) as Array<{ label: string; value: string }>;
  }

  const params = item.params;

  return [
    params.type
      ? {
          label: 'Тип',
          value: enumLabels.electronics.type[params.type],
        }
      : null,
    params.brand ? { label: 'Бренд', value: params.brand } : null,
    params.model ? { label: 'Модель', value: params.model } : null,
    params.condition
      ? {
          label: 'Состояние',
          value: enumLabels.electronics.condition[params.condition],
        }
      : null,
    params.color ? { label: 'Цвет', value: params.color } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;
};

const getMissingFields = (item: Item): string[] => {
  const missingFields: string[] = [];

  if (!item.description?.trim()) {
    missingFields.push('Описание');
  }

  if (item.category === 'auto') {
    const params = item.params;

    if (!params.brand) missingFields.push('Бренд');
    if (!params.model) missingFields.push('Модель');
    if (!params.yearOfManufacture) missingFields.push('Год выпуска');
    if (!params.transmission) missingFields.push('Коробка передач');
    if (!params.mileage) missingFields.push('Пробег');
    if (!params.enginePower) missingFields.push('Мощность');
  }

  if (item.category === 'real_estate') {
    const params = item.params;

    if (!params.type) missingFields.push('Тип');
    if (!params.address) missingFields.push('Адрес');
    if (!params.area) missingFields.push('Площадь');
    if (!params.floor) missingFields.push('Этаж');
  }

  if (item.category === 'electronics') {
    const params = item.params;

    if (!params.type) missingFields.push('Тип');
    if (!params.brand) missingFields.push('Бренд');
    if (!params.model) missingFields.push('Модель');
    if (!params.condition) missingFields.push('Состояние');
    if (!params.color) missingFields.push('Цвет');
  }

  return missingFields;
};

export const AdDetailsPage = () => {
  const { id } = useParams();
  const itemId = Number(id);

  const itemQuery = useQuery({
    queryKey: ['item', itemId],
    queryFn: () => getItemById(itemId),
    enabled: Number.isFinite(itemId),
  });

  if (!Number.isFinite(itemId)) {
    return (
      <main className={classes.page}>
        <section className={classes.content}>
          <div className={classes.stateCard}>
            В URL должен быть числовой идентификатор объявления.
          </div>
        </section>
      </main>
    );
  }

  if (itemQuery.isPending) {
    return (
      <main className={classes.page}>
        <section className={classes.content}>
          <div className={classes.stateCard}>Загружаем данные объявления...</div>
        </section>
      </main>
    );
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <main className={classes.page}>
        <section className={classes.content}>
          <div className={classes.stateCard}>
            Не удалось получить объявление #{itemId}.
          </div>
        </section>
      </main>
    );
  }

  const item = itemQuery.data;
  const specs = getItemSpecs(item);
  const missingFields = getMissingFields(item);

  return (
    <main className={classes.page}>
      <section className={classes.content}>
        <Link to="/ads" className={classes.backLink}>
          ← К объявлениям
        </Link>

        <header className={classes.header}>
          <div className={classes.titleBlock}>
            <h1 className={classes.title}>{item.title}</h1>

            <Link to={`/ads/${item.id}/edit`} className={classes.editButton}>
              Редактировать
              <span className={classes.editIcon} aria-hidden="true" />
            </Link>
          </div>

          <div className={classes.meta}>
            <p className={classes.price}>{formatPrice(item.price)}</p>

            <div className={classes.dates}>
              <div className={classes.dateLine}>
                Опубликовано: {formatDate(item.createdAt)}
              </div>
              <div className={classes.dateLine}>
                Отредактировано: {formatDate(item.updatedAt)}
              </div>
            </div>
          </div>
        </header>

        <div className={classes.separator} />

        <section className={classes.main}>
          <div className={classes.imagePanel}>
            <div className={classes.imagePlaceholder} aria-hidden="true">
              <div className={classes.imageFrame}>
                <span className={classes.imageSun} />
                <span className={classes.imageMountainLeft} />
                <span className={classes.imageMountainRight} />
              </div>
            </div>
          </div>

          <div className={classes.sidebar}>
            {missingFields.length > 0 ? (
              <section className={classes.warningCard}>
                <div className={classes.warningTitleRow}>
                  <span className={classes.warningIcon}>!</span>
                  <h2 className={classes.warningTitle}>Требуются доработки</h2>
                </div>

                <p className={classes.warningText}>У объявления не заполнены поля:</p>
                <ul className={classes.warningList}>
                  {missingFields.map((field) => (
                    <li key={field}>{field}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className={classes.characteristics}>
              <h2 className={classes.sectionTitle}>Характеристики</h2>

              <div className={classes.specs}>
                {specs.map((spec) => (
                  <div key={spec.label} className={classes.specRow}>
                    <div className={classes.specLabel}>{spec.label}</div>
                    <div className={classes.specValue}>{spec.value}</div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </section>

        <section className={classes.description}>
          <h2 className={classes.sectionTitle}>Описание</h2>
          <p className={classes.descriptionText}>
            {item.description?.trim() || 'Описание пока не заполнено.'}
          </p>
        </section>
      </section>
    </main>
  );
};
