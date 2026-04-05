import { notifications } from '@mantine/notifications';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import { getItemById, updateItem } from '@/shared/api/items';
import {
  generateDescriptionSuggestion,
  generatePriceSuggestion,
} from '@/shared/api/llm';
import { env } from '@/shared/config/env';
import { queryClient } from '@/shared/lib/query-client';
import type {
  AutoItemParams,
  ElectronicsItemParams,
  Item,
  ItemCategory,
  RealEstateItemParams,
  UpdateItemPayload,
} from '@/shared/types/items';

import classes from './AdEditPage.module.css';

type EditableParams = {
  type: string;
  brand: string;
  model: string;
  condition: string;
  color: string;
  address: string;
  area: string;
  floor: string;
  yearOfManufacture: string;
  transmission: string;
  mileage: string;
  enginePower: string;
};

type EditFormState = {
  category: ItemCategory;
  title: string;
  price: string;
  description: string;
  params: EditableParams;
};

type SelectOption = {
  value: string;
  label: string;
};

type FieldConfigBase = {
  key: keyof EditableParams;
  label: string;
  required?: boolean;
  invalid?: boolean;
};

type TextFieldConfig = FieldConfigBase & {
  type: 'text';
  inputMode?: 'text' | 'numeric';
};

type SelectFieldConfig = FieldConfigBase & {
  type: 'select';
  options: SelectOption[];
};

type FieldConfig = TextFieldConfig | SelectFieldConfig;

type DiffKind = 'same' | 'added' | 'removed';

type DiffPart = {
  value: string;
  kind: DiffKind;
};

const categoryLabels: Record<ItemCategory, string> = {
  auto: 'Авто',
  electronics: 'Электроника',
  real_estate: 'Недвижимость',
};

const electronicsTypeLabels = {
  phone: 'Телефон',
  laptop: 'Ноутбук',
  misc: 'Разное',
} as const;

const electronicsConditionLabels = {
  new: 'Новый',
  used: 'Б/у',
} as const;

const autoTransmissionLabels = {
  automatic: 'Автомат',
  manual: 'Механика',
} as const;

const realEstateTypeLabels = {
  flat: 'Квартира',
  house: 'Дом',
  room: 'Комната',
} as const;

const editableParamKeys = [
  'type',
  'brand',
  'model',
  'condition',
  'color',
  'address',
  'area',
  'floor',
  'yearOfManufacture',
  'transmission',
  'mileage',
  'enginePower',
] as const;

const createEmptyParams = (): EditableParams => ({
  type: '',
  brand: '',
  model: '',
  condition: '',
  color: '',
  address: '',
  area: '',
  floor: '',
  yearOfManufacture: '',
  transmission: '',
  mileage: '',
  enginePower: '',
});

const toOptions = <T extends string>(labels: Record<T, string>): SelectOption[] => {
  return (Object.keys(labels) as T[]).map((value) => ({
    value,
    label: labels[value],
  }));
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isItemCategory = (value: unknown): value is ItemCategory => {
  return value === 'auto' || value === 'electronics' || value === 'real_estate';
};

const isEditableParams = (value: unknown): value is EditableParams => {
  if (!isRecord(value)) {
    return false;
  }

  return editableParamKeys.every((key) => {
    const fieldValue = value[key];

    return typeof fieldValue === 'string';
  });
};

const isEditFormState = (value: unknown): value is EditFormState => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isItemCategory(value.category) &&
    typeof value.title === 'string' &&
    typeof value.price === 'string' &&
    typeof value.description === 'string' &&
    isEditableParams(value.params)
  );
};

const isElectronicsType = (
  value: string,
): value is NonNullable<ElectronicsItemParams['type']> => {
  return value in electronicsTypeLabels;
};

const isElectronicsCondition = (
  value: string,
): value is NonNullable<ElectronicsItemParams['condition']> => {
  return value in electronicsConditionLabels;
};

const isAutoTransmission = (value: string): value is NonNullable<AutoItemParams['transmission']> => {
  return value in autoTransmissionLabels;
};

const isRealEstateType = (
  value: string,
): value is NonNullable<RealEstateItemParams['type']> => {
  return value in realEstateTypeLabels;
};

const createFormStateFromItem = (item: Item): EditFormState => {
  const params = createEmptyParams();

  if (item.category === 'electronics') {
    params.type = item.params.type ?? '';
    params.brand = item.params.brand ?? '';
    params.model = item.params.model ?? '';
    params.condition = item.params.condition ?? '';
    params.color = item.params.color ?? '';
  }

  if (item.category === 'auto') {
    params.brand = item.params.brand ?? '';
    params.model = item.params.model ?? '';
    params.yearOfManufacture = item.params.yearOfManufacture
      ? String(item.params.yearOfManufacture)
      : '';
    params.transmission = item.params.transmission ?? '';
    params.mileage = item.params.mileage ? String(item.params.mileage) : '';
    params.enginePower = item.params.enginePower ? String(item.params.enginePower) : '';
  }

  if (item.category === 'real_estate') {
    params.type = item.params.type ?? '';
    params.address = item.params.address ?? '';
    params.area = item.params.area ? String(item.params.area) : '';
    params.floor = item.params.floor ? String(item.params.floor) : '';
  }

  return {
    category: item.category,
    title: item.title,
    price: item.price === null ? '' : String(item.price),
    description: item.description ?? '',
    params,
  };
};

const buildDraftStorageKey = (itemId: number) => `ad-edit-draft-${itemId}`;

const readDraftState = (itemId: number): EditFormState | null => {
  const rawDraft = localStorage.getItem(buildDraftStorageKey(itemId));

  if (!rawDraft) {
    return null;
  }

  try {
    const parsedDraft: unknown = JSON.parse(rawDraft);

    if (isEditFormState(parsedDraft)) {
      return parsedDraft;
    }
  } catch {
    // Ignore broken draft and rebuild it from the item payload.
  }

  localStorage.removeItem(buildDraftStorageKey(itemId));

  return null;
};

const buildAiRequestInput = (form: EditFormState) => {
  return {
    category: form.category,
    title: form.title.trim(),
    price: form.price.trim() ? Number(form.price) : null,
    description: form.description.trim(),
    params: Object.fromEntries(
      Object.entries(form.params).map(([key, value]) => [key, value.trim()]),
    ),
  };
};

const tokenizeText = (value: string) => {
  return value.split(/(\s+)/).filter((part) => part.length > 0);
};

const buildDiffParts = (beforeText: string, afterText: string) => {
  const beforeTokens = tokenizeText(beforeText);
  const afterTokens = tokenizeText(afterText);
  const matrix = Array.from({ length: beforeTokens.length + 1 }, () =>
    Array<number>(afterTokens.length + 1).fill(0),
  );

  for (let beforeIndex = beforeTokens.length - 1; beforeIndex >= 0; beforeIndex -= 1) {
    for (let afterIndex = afterTokens.length - 1; afterIndex >= 0; afterIndex -= 1) {
      matrix[beforeIndex][afterIndex] =
        beforeTokens[beforeIndex] === afterTokens[afterIndex]
          ? matrix[beforeIndex + 1][afterIndex + 1] + 1
          : Math.max(matrix[beforeIndex + 1][afterIndex], matrix[beforeIndex][afterIndex + 1]);
    }
  }

  const beforeParts: DiffPart[] = [];
  const afterParts: DiffPart[] = [];
  let beforeIndex = 0;
  let afterIndex = 0;

  while (beforeIndex < beforeTokens.length && afterIndex < afterTokens.length) {
    if (beforeTokens[beforeIndex] === afterTokens[afterIndex]) {
      beforeParts.push({ value: beforeTokens[beforeIndex], kind: 'same' });
      afterParts.push({ value: afterTokens[afterIndex], kind: 'same' });
      beforeIndex += 1;
      afterIndex += 1;
      continue;
    }

    if (matrix[beforeIndex + 1][afterIndex] >= matrix[beforeIndex][afterIndex + 1]) {
      beforeParts.push({ value: beforeTokens[beforeIndex], kind: 'removed' });
      beforeIndex += 1;
      continue;
    }

    afterParts.push({ value: afterTokens[afterIndex], kind: 'added' });
    afterIndex += 1;
  }

  while (beforeIndex < beforeTokens.length) {
    beforeParts.push({ value: beforeTokens[beforeIndex], kind: 'removed' });
    beforeIndex += 1;
  }

  while (afterIndex < afterTokens.length) {
    afterParts.push({ value: afterTokens[afterIndex], kind: 'added' });
    afterIndex += 1;
  }

  return { beforeParts, afterParts };
};

const buildPayloadFromForm = (form: EditFormState): UpdateItemPayload => {
  const price = Number(form.price);

  if (form.category === 'electronics') {
    return {
      category: form.category,
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      price,
      params: {
        type: isElectronicsType(form.params.type) ? form.params.type : undefined,
        brand: form.params.brand.trim() || undefined,
        model: form.params.model.trim() || undefined,
        condition: isElectronicsCondition(form.params.condition)
          ? form.params.condition
          : undefined,
        color: form.params.color.trim() || undefined,
      },
    };
  }

  if (form.category === 'auto') {
    return {
      category: form.category,
      title: form.title.trim(),
      description: form.description.trim() || undefined,
      price,
      params: {
        brand: form.params.brand.trim() || undefined,
        model: form.params.model.trim() || undefined,
        yearOfManufacture: form.params.yearOfManufacture
          ? Number(form.params.yearOfManufacture)
          : undefined,
        transmission: isAutoTransmission(form.params.transmission)
          ? form.params.transmission
          : undefined,
        mileage: form.params.mileage ? Number(form.params.mileage) : undefined,
        enginePower: form.params.enginePower ? Number(form.params.enginePower) : undefined,
      },
    };
  }

  return {
    category: form.category,
    title: form.title.trim(),
    description: form.description.trim() || undefined,
    price,
    params: {
      type: isRealEstateType(form.params.type) ? form.params.type : undefined,
      address: form.params.address.trim() || undefined,
      area: form.params.area ? Number(form.params.area) : undefined,
      floor: form.params.floor ? Number(form.params.floor) : undefined,
    },
  };
};

const getCharacteristicsFields = (form: EditFormState, needsRevision: boolean): FieldConfig[] => {
  const typeInvalid =
    (form.category === 'electronics' || form.category === 'real_estate') && !form.params.type;

  if (form.category === 'electronics') {
    return [
      {
        key: 'type',
        label: 'Тип',
        required: true,
        type: 'select',
        options: toOptions(electronicsTypeLabels),
        invalid: typeInvalid,
      },
      { key: 'brand', label: 'Бренд', type: 'text' },
      { key: 'model', label: 'Модель', type: 'text' },
      {
        key: 'color',
        label: 'Цвет',
        type: 'text',
        invalid: needsRevision && !form.params.color,
      },
      {
        key: 'condition',
        label: 'Состояние',
        type: 'select',
        options: toOptions(electronicsConditionLabels),
        invalid: needsRevision && !form.params.condition,
      },
    ];
  }

  if (form.category === 'auto') {
    return [
      { key: 'brand', label: 'Бренд', type: 'text' },
      { key: 'model', label: 'Модель', type: 'text' },
      { key: 'yearOfManufacture', label: 'Год выпуска', type: 'text', inputMode: 'numeric' },
      {
        key: 'transmission',
        label: 'Коробка передач',
        type: 'select',
        options: toOptions(autoTransmissionLabels),
      },
      { key: 'mileage', label: 'Пробег', type: 'text', inputMode: 'numeric' },
      { key: 'enginePower', label: 'Мощность', type: 'text', inputMode: 'numeric' },
    ];
  }

  return [
    {
      key: 'type',
      label: 'Тип',
      required: true,
      type: 'select',
      options: toOptions(realEstateTypeLabels),
      invalid: typeInvalid,
    },
    { key: 'address', label: 'Адрес', type: 'text' },
    { key: 'area', label: 'Площадь', type: 'text', inputMode: 'numeric' },
    { key: 'floor', label: 'Этаж', type: 'text', inputMode: 'numeric' },
  ];
};

type AdEditFormProps = {
  item: Item;
  itemId: number;
};

const AdEditForm = ({ item, itemId }: AdEditFormProps) => {
  const navigate = useNavigate();
  const [form, setForm] = useState<EditFormState>(() => {
    return readDraftState(itemId) ?? createFormStateFromItem(item);
  });
  const [suggestedPrice, setSuggestedPrice] = useState<number | null>(null);
  const [suggestedPriceReasoning, setSuggestedPriceReasoning] = useState('');
  const [suggestedDescription, setSuggestedDescription] = useState('');

  useEffect(() => {
    localStorage.setItem(buildDraftStorageKey(itemId), JSON.stringify(form));
  }, [form, itemId]);

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateItemPayload) => updateItem(itemId, payload),
    onSuccess: async () => {
      localStorage.removeItem(buildDraftStorageKey(itemId));

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['item', itemId] }),
        queryClient.invalidateQueries({ queryKey: ['items'] }),
      ]);

      notifications.show({
        color: 'green',
        title: 'Сохранено',
        message: 'Изменения объявления успешно сохранены.',
      });

      void navigate(`/ads/${itemId}`);
    },
    onError: () => {
      notifications.show({
        color: 'red',
        title: 'Ошибка',
        message: 'Не удалось сохранить объявление. Проверь поля и попробуй снова.',
      });
    },
  });

  const titleInvalid = !form.title.trim();
  const priceInvalid = !form.price.trim() || Number(form.price) <= 0;
  const descriptionLength = form.description.length;
  const descriptionButtonLabel = form.description.trim()
    ? 'Улучшить описание'
    : 'Придумать описание';
  const priceButtonLabel = suggestedPrice !== null ? 'Повторить запрос' : 'Узнать рыночную цену';
  const characteristicsFields = getCharacteristicsFields(form, item.needsRevision);
  const descriptionDiff = suggestedDescription
    ? buildDiffParts(form.description.trim(), suggestedDescription)
    : null;

  const priceSuggestionMutation = useMutation({
    mutationFn: () => generatePriceSuggestion(buildAiRequestInput(form)),
    onSuccess: (result) => {
      setSuggestedPrice(result.price);
      setSuggestedPriceReasoning(result.reasoning ?? '');

      notifications.show({
        color: 'yellow',
        title: 'Цена от AI готова',
        message: `Получили рекомендацию: ${new Intl.NumberFormat('ru-RU').format(result.price)} ₽`,
      });
    },
    onError: () => {
      notifications.show({
        color: 'red',
        title: 'Не удалось получить цену',
        message:
          env.llm.provider === 'ollama'
            ? 'Проверь, что Ollama запущена и модель доступна локально.'
            : 'Проверь настройки LLM в .env и попробуй еще раз.',
      });
    },
  });

  const descriptionSuggestionMutation = useMutation({
    mutationFn: () => generateDescriptionSuggestion(buildAiRequestInput(form)),
    onSuccess: (result) => {
      setSuggestedDescription(result.description);

      notifications.show({
        color: 'yellow',
        title: 'Описание от AI готово',
        message: 'Можно просмотреть результат и применить его в форму.',
      });
    },
    onError: () => {
      notifications.show({
        color: 'red',
        title: 'Не удалось получить описание',
        message:
          env.llm.provider === 'ollama'
            ? 'Проверь, что Ollama запущена и модель доступна локально.'
            : 'Проверь настройки LLM в .env и попробуй еще раз.',
      });
    },
  });

  const isBusy =
    updateMutation.isPending ||
    priceSuggestionMutation.isPending ||
    descriptionSuggestionMutation.isPending;

  const setField = (field: keyof EditFormState, value: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      [field]: value,
    }));
  };

  const setParamField = (field: keyof EditableParams, value: string) => {
    setForm((currentForm) => ({
      ...currentForm,
      params: {
        ...currentForm.params,
        [field]: value,
      },
    }));
  };

  const handleSave = () => {
    if (!form.title.trim() || !form.price.trim() || Number(form.price) <= 0) {
      notifications.show({
        color: 'red',
        title: 'Проверь форму',
        message: 'Название и цена обязательны для сохранения.',
      });

      return;
    }

    updateMutation.mutate(buildPayloadFromForm(form));
  };

  const handleSuggestPrice = () => {
    priceSuggestionMutation.mutate();
  };

  const handleImproveDescription = () => {
    descriptionSuggestionMutation.mutate();
  };

  return (
    <>
      <h1 className={classes.title}>Редактирование объявления</h1>

      <section className={classes.section}>
        <div className={classes.fieldBlock}>
          <label className={classes.fieldLabel}>Категория</label>
          <div className={classes.selectWrap}>
            <select className={classes.select} value={form.category} disabled>
              <option value={form.category}>{categoryLabels[form.category]}</option>
            </select>
          </div>
        </div>
      </section>

      <div className={classes.separator} />

      <section className={classes.section}>
        <div className={classes.fieldBlock}>
          <label className={`${classes.fieldLabel} ${classes.fieldLabelRequired}`}>Название</label>
          <div className={classes.inputWrap}>
            <input
              value={form.title}
              onChange={(event) => setField('title', event.target.value)}
              placeholder="Название объявления"
              className={`${classes.input} ${titleInvalid ? classes.inputInvalid : ''}`}
            />
            {form.title ? (
              <button
                type="button"
                className={classes.clearButton}
                onClick={() => setField('title', '')}
                aria-label="Очистить название"
              />
            ) : null}
          </div>
        </div>
      </section>

      <div className={classes.separator} />

      <section className={classes.section}>
        <div className={classes.row}>
          <div className={classes.fieldBlock}>
            <label className={`${classes.fieldLabel} ${classes.fieldLabelRequired}`}>Цена</label>
            <div className={classes.inputWrap}>
              <input
                value={form.price}
                onChange={(event) =>
                  setField('price', event.target.value.replace(/[^\d]/g, ''))
                }
                inputMode="numeric"
                placeholder="Цена"
                className={`${classes.input} ${priceInvalid ? classes.inputInvalid : ''}`}
              />
              {form.price ? (
                <button
                  type="button"
                  className={classes.clearButton}
                  onClick={() => setField('price', '')}
                  aria-label="Очистить цену"
                />
              ) : null}
            </div>
          </div>

          <button
            type="button"
            className={classes.actionButton}
            onClick={handleSuggestPrice}
            disabled={isBusy}
          >
            <span className={classes.buttonIcon} aria-hidden="true" />
            {priceSuggestionMutation.isPending ? 'Запрашиваем цену...' : priceButtonLabel}
          </button>
        </div>

        {suggestedPrice !== null ? (
          <div className={classes.aiSuggestion}>
            <div className={classes.aiSuggestionBody}>
              <div className={classes.aiSuggestionTitle}>AI предложил цену</div>
              <div className={classes.aiSuggestionValue}>
                {new Intl.NumberFormat('ru-RU').format(suggestedPrice)} ₽
              </div>
              {suggestedPriceReasoning ? (
                <div className={classes.aiSuggestionText}>{suggestedPriceReasoning}</div>
              ) : null}
            </div>

            <div className={classes.aiSuggestionActions}>
              <button
                type="button"
                className={classes.applyButton}
                onClick={() => {
                  setField('price', String(suggestedPrice));
                  setSuggestedPrice(null);
                  setSuggestedPriceReasoning('');
                }}
                disabled={updateMutation.isPending}
              >
                Применить
              </button>
              <button
                type="button"
                className={classes.dismissButton}
                onClick={() => {
                  setSuggestedPrice(null);
                  setSuggestedPriceReasoning('');
                }}
                disabled={updateMutation.isPending}
              >
                Скрыть
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <div className={classes.separator} />

      <section className={classes.section}>
        <h2 className={classes.sectionTitle}>Характеристики</h2>

        {characteristicsFields.map((field) => {
          const value = form.params[field.key];

          return (
            <div key={field.key} className={classes.fieldBlock}>
              <label
                className={`${classes.fieldLabel} ${
                  field.required ? classes.fieldLabelRequired : ''
                }`}
              >
                {field.label}
              </label>

              {field.type === 'select' ? (
                <div className={classes.selectWrap}>
                  <select
                    value={value}
                    onChange={(event) => setParamField(field.key, event.target.value)}
                    className={`${classes.select} ${field.invalid ? classes.selectInvalid : ''}`}
                  >
                    <option value="">{field.label}</option>
                    {field.options.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className={classes.inputWrap}>
                  <input
                    value={value}
                    onChange={(event) =>
                      setParamField(
                        field.key,
                        field.inputMode === 'numeric'
                          ? event.target.value.replace(/[^\d]/g, '')
                          : event.target.value,
                      )
                    }
                    inputMode={field.inputMode}
                    placeholder={field.label}
                    className={`${classes.input} ${field.invalid ? classes.inputInvalid : ''}`}
                  />
                  {value ? (
                    <button
                      type="button"
                      className={classes.clearButton}
                      onClick={() => setParamField(field.key, '')}
                      aria-label={`Очистить поле ${field.label}`}
                    />
                  ) : null}
                </div>
              )}
            </div>
          );
        })}
      </section>

      <div className={classes.separator} />

      <section className={classes.section}>
        <h2 className={classes.sectionTitle}>Описание</h2>

        <div className={classes.textareaWrap}>
          <textarea
            value={form.description}
            onChange={(event) => setField('description', event.target.value.slice(0, 1000))}
            className={classes.textarea}
          />
        </div>

        <div className={classes.descriptionFooter}>
          <button
            type="button"
            className={classes.ghostButton}
            onClick={handleImproveDescription}
            disabled={isBusy}
          >
            <span className={classes.buttonIcon} aria-hidden="true" />
            {descriptionSuggestionMutation.isPending
              ? 'Генерируем описание...'
              : descriptionButtonLabel}
          </button>

          <span className={classes.counter}>{descriptionLength} / 1000</span>
        </div>

        {suggestedDescription ? (
          <div className={classes.aiSuggestionCompare}>
            <div className={classes.aiSuggestionHeader}>
              <div className={classes.aiSuggestionTitle}>
                AI подготовил новый вариант описания
              </div>

              <div className={classes.aiSuggestionActions}>
                <button
                  type="button"
                  className={classes.applyButton}
                  onClick={() => {
                    setField('description', suggestedDescription);
                    setSuggestedDescription('');
                  }}
                  disabled={updateMutation.isPending}
                >
                  Применить
                </button>
                <button
                  type="button"
                  className={classes.dismissButton}
                  onClick={() => setSuggestedDescription('')}
                  disabled={updateMutation.isPending}
                >
                  Скрыть
                </button>
              </div>
            </div>

            <div className={classes.compareGrid}>
              <section className={classes.compareCard}>
                <div className={classes.compareLabel}>Сейчас</div>
                <div className={classes.diffText}>
                  {descriptionDiff
                    ? descriptionDiff.beforeParts.map((part, index) => (
                        <span
                          key={`before-${index}`}
                          className={
                            part.kind === 'removed'
                              ? classes.diffRemoved
                              : classes.diffSame
                          }
                        >
                          {part.value}
                        </span>
                      ))
                    : form.description.trim() || 'Описание пока пустое.'}
                </div>
              </section>

              <section className={classes.compareCardActive}>
                <div className={classes.compareLabel}>AI предлагает</div>
                <div className={classes.diffText}>
                  {descriptionDiff
                    ? descriptionDiff.afterParts.map((part, index) => (
                        <span
                          key={`after-${index}`}
                          className={
                            part.kind === 'added'
                              ? classes.diffAdded
                              : classes.diffSame
                          }
                        >
                          {part.value}
                        </span>
                      ))
                    : suggestedDescription}
                </div>
              </section>
            </div>
          </div>
        ) : null}
      </section>

      <div className={classes.actions}>
        <button
          type="button"
          className={classes.primaryButton}
          onClick={handleSave}
          disabled={isBusy}
        >
          {updateMutation.isPending ? 'Сохраняем...' : 'Сохранить'}
        </button>
        <button
          type="button"
          className={classes.secondaryButton}
          onClick={() => {
            void navigate(`/ads/${itemId}`);
          }}
          disabled={updateMutation.isPending}
        >
          Отменить
        </button>
      </div>
    </>
  );
};

export const AdEditPage = () => {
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
          <div className={classes.stateCard}>Загружаем форму редактирования...</div>
        </section>
      </main>
    );
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <main className={classes.page}>
        <section className={classes.content}>
          <div className={classes.stateCard}>Не удалось получить объявление #{itemId}.</div>
        </section>
      </main>
    );
  }

  return (
    <main className={classes.page}>
      <section className={classes.content}>
        <AdEditForm key={itemId} item={itemQuery.data} itemId={itemId} />
      </section>
    </main>
  );
};
