import { useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import { Badge, Checkbox, Input, NativeSelect, Textarea } from '@/components/ui';
import { FormField, FormSection } from './FormSystem';
import {
  evaluateFieldVisibility,
  getOptionDisplayLabel,
  getVisibleFieldOptions,
  type IndustryCategoryConfig,
  type LeadFieldDefinition,
} from '@/lib/industryConfig';

interface DynamicLeadFieldsProps {
  config: IndustryCategoryConfig | null;
  subcategory: string;
  onSubcategoryChange: (value: string) => void;
  values: Record<string, string | string[]>;
  onChange: (fieldKey: string, value: string | string[]) => void;
  errors?: Record<string, string>;
  idPrefix?: string;
}

export function DynamicLeadFields({
  config,
  subcategory,
  onSubcategoryChange,
  values,
  onChange,
  errors = {},
  idPrefix = 'dyn',
}: DynamicLeadFieldsProps) {
  const activeSubcategories = useMemo(
    () => (config?.subcategories || []).filter((s) => s.isActive !== false),
    [config]
  );

  const groupedFields = useMemo(() => {
    if (!config) return [];
    const groups = [...config.fieldGroups].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const map = new Map<string, { id: string; label: string; fields: LeadFieldDefinition[] }>();
    groups.forEach((g) => map.set(g.id, { id: g.id, label: g.label, fields: [] }));

    config.fields.forEach((field) => {
      if (!evaluateFieldVisibility(field, subcategory, values)) return;
      const targetGroup = map.get(field.fieldGroup);
      if (targetGroup) {
        targetGroup.fields.push(field);
      } else {
        const fallbackId = 'additional-details';
        if (!map.has(fallbackId)) {
          map.set(fallbackId, { id: fallbackId, label: `${config.label} Details`, fields: [] });
        }
        map.get(fallbackId)!.fields.push(field);
      }
    });

    return Array.from(map.values()).filter((g) => g.fields.length > 0);
  }, [config, subcategory, values]);

  if (!config) {
    return (
      <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3.5 text-xs text-muted-foreground">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-warning" />
        <div>
          <p className="font-medium text-foreground">No brand industry category configured</p>
          <p>
            Only standard common fields are shown. Assign an Industry Category to this brand in Brand Management to unlock category-specific fields and options.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {activeSubcategories.length > 0 && (
        <FormSection
          title={`${config.label} Classification`}
          description="Select a subcategory to tailor available fields for this lead."
        >
          <FormField label="Industry Subcategory" htmlFor={`${idPrefix}-subcategory`}>
            <NativeSelect
              id={`${idPrefix}-subcategory`}
              value={subcategory}
              onChange={(e) => onSubcategoryChange(e.target.value)}
            >
              <option value="">All Subcategories</option>
              {activeSubcategories.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
        </FormSection>
      )}

      {groupedFields.map((group) => (
        <FormSection key={group.id} title={group.label}>
          {group.fields.map((field) => {
            const fieldId = `${idPrefix}-${field.fieldKey}`;
            const errorMsg = errors[field.fieldKey];
            const currentVal = values[field.fieldKey];
            const activeOptions = getVisibleFieldOptions(field, values);

            if (field.fieldType === 'checkbox') {
              const checked =
                currentVal === 'true' ||
                (Array.isArray(currentVal) && currentVal.includes('true'));
              return (
                <FormField
                  key={field.fieldKey}
                  label={field.label}
                  htmlFor={fieldId}
                  required={field.isRequired}
                  error={errorMsg}
                  description={field.helperText}
                >
                  <label className="flex items-center gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 text-sm cursor-pointer">
                    <Checkbox
                      id={fieldId}
                      checked={checked}
                      onCheckedChange={(isChecked) =>
                        onChange(field.fieldKey, isChecked ? 'true' : '')
                      }
                    />
                    <span className="text-foreground">{field.placeholder || 'Yes'}</span>
                  </label>
                </FormField>
              );
            }

            if (field.fieldType === 'multiselect') {
              const selectedArr = Array.isArray(currentVal)
                ? currentVal
                : typeof currentVal === 'string' && currentVal
                  ? currentVal.split(',').map((s) => s.trim()).filter(Boolean)
                  : [];

              return (
                <FormField
                  key={field.fieldKey}
                  label={field.label}
                  htmlFor={fieldId}
                  required={field.isRequired}
                  error={errorMsg}
                  description={field.helperText}
                  className="sm:col-span-2"
                >
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 rounded-lg border border-border bg-muted/20 p-3">
                    {activeOptions.map((opt) => {
                      const checked = selectedArr.includes(opt.value);
                      return (
                        <label
                          key={opt.value}
                          className="flex items-center gap-2 rounded px-1.5 py-1 text-xs cursor-pointer hover:bg-accent/50"
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(isChecked) => {
                              const next = isChecked
                                ? [...selectedArr, opt.value]
                                : selectedArr.filter((v) => v !== opt.value);
                              onChange(field.fieldKey, next);
                            }}
                          />
                          <span className="text-foreground truncate">{opt.label}</span>
                        </label>
                      );
                    })}
                    {/* Preserve previously selected disabled option if present */}
                    {selectedArr
                      .filter((v) => !activeOptions.some((o) => o.value === v))
                      .map((legacyVal) => (
                        <label
                          key={legacyVal}
                          className="flex items-center gap-2 rounded px-1.5 py-1 text-xs cursor-pointer"
                        >
                          <Checkbox
                            checked={true}
                            onCheckedChange={() =>
                              onChange(
                                field.fieldKey,
                                selectedArr.filter((v) => v !== legacyVal)
                              )
                            }
                          />
                          <span className="text-muted-foreground truncate">
                            {getOptionDisplayLabel(field, legacyVal)} (Archived)
                          </span>
                        </label>
                      ))}
                  </div>
                </FormField>
              );
            }

            if (field.fieldType === 'select') {
              const strVal = Array.isArray(currentVal) ? currentVal[0] || '' : String(currentVal || '');
              const hasArchivedSelected =
                Boolean(strVal) && !activeOptions.some((o) => o.value === strVal);

              return (
                <FormField
                  key={field.fieldKey}
                  label={field.label}
                  htmlFor={fieldId}
                  required={field.isRequired}
                  error={errorMsg}
                  description={field.helperText}
                >
                  <NativeSelect
                    id={fieldId}
                    value={strVal}
                    error={Boolean(errorMsg)}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  >
                    <option value="">Select {field.label}...</option>
                    {activeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                    {hasArchivedSelected && (
                      <option value={strVal}>
                        {getOptionDisplayLabel(field, strVal)} (Archived)
                      </option>
                    )}
                  </NativeSelect>
                </FormField>
              );
            }

            if (field.fieldType === 'textarea') {
              const strVal = Array.isArray(currentVal) ? currentVal.join(', ') : String(currentVal || '');
              return (
                <FormField
                  key={field.fieldKey}
                  label={field.label}
                  htmlFor={fieldId}
                  required={field.isRequired}
                  error={errorMsg}
                  description={field.helperText}
                  className="sm:col-span-2"
                >
                  <Textarea
                    id={fieldId}
                    rows={3}
                    value={strVal}
                    error={Boolean(errorMsg)}
                    placeholder={field.placeholder}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  />
                </FormField>
              );
            }

            const strVal = Array.isArray(currentVal) ? currentVal.join(', ') : String(currentVal || '');
            const inputType =
              field.fieldType === 'number' || field.fieldType === 'currency'
                ? 'number'
                : field.fieldType === 'date'
                  ? 'date'
                  : 'text';

            return (
              <FormField
                key={field.fieldKey}
                label={field.label}
                htmlFor={fieldId}
                required={field.isRequired}
                error={errorMsg}
                description={field.helperText}
              >
                <Input
                  id={fieldId}
                  type={inputType}
                  value={strVal}
                  error={Boolean(errorMsg)}
                  placeholder={field.placeholder}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                />
              </FormField>
            );
          })}
        </FormSection>
      ))}
    </div>
  );
}

export function DynamicLeadDetailsSections({
  config,
  subcategory,
  customValues,
}: {
  config: IndustryCategoryConfig | null;
  subcategory?: string;
  customValues: Record<string, string | string[]>;
}) {
  const entries = Object.entries(customValues).filter(([, val]) =>
    Array.isArray(val) ? val.length > 0 : String(val || '').trim() !== ''
  );

  if (!config && entries.length === 0) return null;

  if (!config) {
    return (
      <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Category Details
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {entries.map(([key, val]) => (
            <div key={key}>
              <span className="text-xs text-muted-foreground block capitalize">
                {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
              </span>
              <span className="font-medium">
                {Array.isArray(val) ? val.join(', ') : String(val)}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const subcategoryLabel = subcategory
    ? config.subcategories.find((s) => s.id === subcategory)?.label || subcategory
    : '';

  const renderedKeys = new Set<string>();
  const sections = [...config.fieldGroups]
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
    .map((group) => {
      const fields = config.fields
        .filter((f) => f.fieldGroup === group.id)
        .filter((f) => {
          const val = customValues[f.fieldKey];
          const hasValue = Array.isArray(val) ? val.length > 0 : String(val || '').trim() !== '';
          return hasValue || evaluateFieldVisibility(f, subcategory || '', customValues);
        });
      fields.forEach((f) => renderedKeys.add(f.fieldKey));
      return { group, fields };
    })
    .filter((s) => s.fields.length > 0);

  const unmappedEntries = entries.filter(([k]) => !renderedKeys.has(k));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="info">{config.label}</Badge>
        {subcategoryLabel && <Badge variant="secondary">{subcategoryLabel}</Badge>}
      </div>

      {sections.map(({ group, fields }) => (
        <div key={group.id} className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {group.label}
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {fields.map((field) => {
              const raw = customValues[field.fieldKey];
              let display = getOptionDisplayLabel(field, raw);
              if (field.fieldType === 'currency' && raw && !Array.isArray(raw)) {
                const num = Number(raw);
                if (!Number.isNaN(num)) display = `₹${num.toLocaleString('en-IN')}`;
              }
              return (
                <div key={field.fieldKey}>
                  <span className="text-xs text-muted-foreground block">{field.label}</span>
                  <span className="font-medium">{display}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {unmappedEntries.length > 0 && (
        <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Additional Stored Fields
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {unmappedEntries.map(([k, v]) => (
              <div key={k}>
                <span className="text-xs text-muted-foreground block capitalize">
                  {k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                </span>
                <span className="font-medium">{Array.isArray(v) ? v.join(', ') : String(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
