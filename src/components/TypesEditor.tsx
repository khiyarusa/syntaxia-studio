import { useState } from 'react';
import type { TypeDefinitions } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';

interface TypesEditorProps {
  types: TypeDefinitions;
  onChange: (types: TypeDefinitions) => void;
}

function splitMembers(value: string): string[] {
  return value.split(',').map((item) => item.trim());
}

function uniqueName(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n += 1) {
    const candidate = `${base}${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}X`;
}

const VISIBLE_STEP = 40;

export function TypesEditor({ types, onChange }: TypesEditorProps) {
  const { t, formatNumber } = useI18n();
  const [limits, setLimits] = useState({ structs: VISIBLE_STEP, enums: VISIBLE_STEP, unions: VISIBLE_STEP });
  const showMore = (kind: 'structs' | 'enums' | 'unions') => {
    setLimits((current) => ({ ...current, [kind]: current[kind] + VISIBLE_STEP }));
  };
  const moreButton = (kind: 'structs' | 'enums' | 'unions', total: number) => {
    if (total <= limits[kind]) return null;
    const shown = Math.min(limits[kind], total);
    return (
      <div className="types-window-controls">
        <p className="field-hint">
          {t('typesWindowNote', {
            shown: formatNumber(shown),
            total: formatNumber(total),
          })}
        </p>
        <button type="button" className="btn btn-secondary btn-small" onClick={() => showMore(kind)}>
          {t('typesShowMore', {
            shown: formatNumber(shown),
            total: formatNumber(total),
          })}
        </button>
      </div>
    );
  };
  const takenNames = new Set(
    [...types.structs, ...types.enums, ...types.unions].map((item) => item.name),
  );
  const isEmpty =
    types.structs.length === 0 &&
    types.enums.length === 0 &&
    types.unions.length === 0;

  const addStruct = () => {
    const name = uniqueName('NewStruct', takenNames);
    onChange({
      ...types,
      structs: [
        ...types.structs,
        { name, fields: [{ name: 'value', type: 'any' }] },
      ],
    });
  };

  const addEnum = () => {
    const name = uniqueName('NewEnum', takenNames);
    onChange({
      ...types,
      enums: [...types.enums, { name, variants: ['First'] }],
    });
  };

  const addUnion = () => {
    const name = uniqueName('NewUnion', takenNames);
    onChange({
      ...types,
      unions: [...types.unions, { name, types: ['number', 'text'] }],
    });
  };

  return (
    <div className="designer-section types-section">
      <h3>{t('typesSectionTitle')}</h3>
      <p className="field-hint">{t('typesSectionHint')}</p>

      {isEmpty && <p className="types-empty">{t('noCustomTypes')}</p>}

      {types.structs.slice(0, limits.structs).map((item, si) => (
        <div className="type-block" key={`struct-${si}`}>
          <div className="type-block__head">
            <span className="type-kind-chip">{t('structLabel')}</span>
            <input
              className="text-input text-input--compact"
              value={item.name}
              onChange={(event) => {
                const next = types.structs.map((entry, index) =>
                  index === si ? { ...entry, name: event.target.value } : entry,
                );
                onChange({ ...types, structs: next });
              }}
              aria-label={`${t('typeNameLabel')} — ${t('structLabel')} ${si + 1}`}
              placeholder={t('typeNameLabel')}
              autoComplete="off"
              spellCheck={false}
              dir="auto"
            />
            <button
              type="button"
              className="btn btn-secondary btn-small"
              aria-label={t('removeTypeLabel', { name: item.name || t('structLabel') })}
              onClick={() =>
                onChange({
                  ...types,
                  structs: types.structs.filter((_, index) => index !== si),
                })
              }
            >
              ×
            </button>
          </div>
          <div className="type-fields">
            {item.fields.map((field, fi) => (
              <div className="type-field-row" key={`field-${si}-${fi}`}>
                <input
                  className="text-input text-input--compact"
                  value={field.name}
                  onChange={(event) => {
                    const next = types.structs.map((entry, index) =>
                      index === si
                        ? {
                            ...entry,
                            fields: entry.fields.map((f, fIndex) =>
                              fIndex === fi ? { ...f, name: event.target.value } : f,
                            ),
                          }
                        : entry,
                    );
                    onChange({ ...types, structs: next });
                  }}
                  aria-label={`${t('fieldNameLabel')} — ${item.name} #${fi + 1}`}
                  placeholder={t('fieldNameLabel')}
                  autoComplete="off"
                  spellCheck={false}
                  dir="auto"
                />
                <input
                  className="text-input text-input--compact type-input"
                  value={field.type}
                  onChange={(event) => {
                    const next = types.structs.map((entry, index) =>
                      index === si
                        ? {
                            ...entry,
                            fields: entry.fields.map((f, fIndex) =>
                              fIndex === fi ? { ...f, type: event.target.value } : f,
                            ),
                          }
                        : entry,
                    );
                    onChange({ ...types, structs: next });
                  }}
                  aria-label={`${t('fieldTypeLabel')} — ${item.name} #${fi + 1}`}
                  placeholder={t('typePlaceholder')}
                  autoComplete="off"
                  spellCheck={false}
                  dir="ltr"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  aria-label={`${t('removeField')} — ${field.name || t('fieldNameLabel')}`}
                  onClick={() =>
                    onChange({
                      ...types,
                      structs: types.structs.map((entry, index) =>
                        index === si
                          ? {
                              ...entry,
                              fields: entry.fields.filter((_, fIndex) => fIndex !== fi),
                            }
                          : entry,
                      ),
                    })
                  }
                >
                  ×
                </button>
              </div>
            ))}
            <button
              type="button"
              className="btn btn-secondary btn-small types-add-field"
              onClick={() => {
                const taken = new Set(item.fields.map((f) => f.name));
                const fieldName = uniqueName('field', taken);
                onChange({
                  ...types,
                  structs: types.structs.map((entry, index) =>
                    index === si
                      ? { ...entry, fields: [...entry.fields, { name: fieldName, type: 'any' }] }
                      : entry,
                  ),
                });
              }}
            >
              + {t('addField')}
            </button>
          </div>
        </div>
      ))}

      {moreButton('structs', types.structs.length)}

      {types.enums.slice(0, limits.enums).map((item, ei) => (
        <div className="type-block" key={`enum-${ei}`}>
          <div className="type-block__head">
            <span className="type-kind-chip">{t('enumLabel')}</span>
            <input
              className="text-input text-input--compact"
              value={item.name}
              onChange={(event) => {
                const next = types.enums.map((entry, index) =>
                  index === ei ? { ...entry, name: event.target.value } : entry,
                );
                onChange({ ...types, enums: next });
              }}
              aria-label={`${t('typeNameLabel')} — ${t('enumLabel')} ${ei + 1}`}
              placeholder={t('typeNameLabel')}
              autoComplete="off"
              spellCheck={false}
              dir="auto"
            />
            <button
              type="button"
              className="btn btn-secondary btn-small"
              aria-label={t('removeTypeLabel', { name: item.name || t('enumLabel') })}
              onClick={() =>
                onChange({
                  ...types,
                  enums: types.enums.filter((_, index) => index !== ei),
                })
              }
            >
              ×
            </button>
          </div>
          <input
            className="text-input text-input--compact"
            value={item.variants.join(', ')}
            onChange={(event) => {
              const next = types.enums.map((entry, index) =>
                index === ei
                  ? { ...entry, variants: splitMembers(event.target.value) }
                  : entry,
              );
              onChange({ ...types, enums: next });
            }}
            aria-label={`${t('variantsLabel')} — ${item.name}`}
            placeholder="Red, Green, Blue"
            autoComplete="off"
            spellCheck={false}
            dir="auto"
          />
        </div>
      ))}

      {moreButton('enums', types.enums.length)}

      {types.unions.slice(0, limits.unions).map((item, ui) => (
        <div className="type-block" key={`union-${ui}`}>
          <div className="type-block__head">
            <span className="type-kind-chip">{t('unionLabel')}</span>
            <input
              className="text-input text-input--compact"
              value={item.name}
              onChange={(event) => {
                const next = types.unions.map((entry, index) =>
                  index === ui ? { ...entry, name: event.target.value } : entry,
                );
                onChange({ ...types, unions: next });
              }}
              aria-label={`${t('typeNameLabel')} — ${t('unionLabel')} ${ui + 1}`}
              placeholder={t('typeNameLabel')}
              autoComplete="off"
              spellCheck={false}
              dir="auto"
            />
            <button
              type="button"
              className="btn btn-secondary btn-small"
              aria-label={t('removeTypeLabel', { name: item.name || t('unionLabel') })}
              onClick={() =>
                onChange({
                  ...types,
                  unions: types.unions.filter((_, index) => index !== ui),
                })
              }
            >
              ×
            </button>
          </div>
          <input
            className="text-input text-input--compact type-input"
            value={item.types.join(', ')}
            onChange={(event) => {
              const next = types.unions.map((entry, index) =>
                index === ui
                  ? { ...entry, types: splitMembers(event.target.value) }
                  : entry,
              );
              onChange({ ...types, unions: next });
            }}
            aria-label={`${t('unionTypesLabel')} — ${item.name}`}
            placeholder="number, text"
            autoComplete="off"
            spellCheck={false}
            dir="ltr"
          />
        </div>
      ))}

      <div className="type-add-actions">
        <button type="button" className="btn btn-secondary btn-small" onClick={addStruct}>
          + {t('addStruct')}
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={addEnum}>
          + {t('addEnum')}
        </button>
        <button type="button" className="btn btn-secondary btn-small" onClick={addUnion}>
          + {t('addUnion')}
        </button>
      </div>
      {moreButton('unions', types.unions.length)}
    </div>
  );
}
