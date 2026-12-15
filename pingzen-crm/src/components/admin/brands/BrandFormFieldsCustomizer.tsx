import { useState } from 'react';
import { Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { FormField, FormSection } from '@/components/shared';
import {
  Badge,
  Button,
  Input,
  Label,
  NativeSelect,
  Switch,
} from '@/components/ui';
import type {
  IndustryCategoryConfig,
  LeadFieldDefinition,
  LeadFieldOption,
  LeadFieldType,
} from '@/lib/industryConfig';

const FIELD_TYPES: Array<{ value: LeadFieldType; label: string }> = [
  { value: 'select', label: 'Dropdown (Select)' },
  { value: 'multiselect', label: 'Multi-Select' },
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'checkbox', label: 'Checkbox' },
];

function slugifyFieldKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function slugifyOptionValue(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

interface BrandFormFieldsCustomizerProps {
  config: IndustryCategoryConfig | null;
  loading?: boolean;
  isCustomized?: boolean;
  onChange: (next: IndustryCategoryConfig) => void;
  onReset: () => void;
}

export function BrandFormFieldsCustomizer({
  config,
  loading = false,
  isCustomized = false,
  onChange,
  onReset,
}: BrandFormFieldsCustomizerProps) {
  const [newOptionInputs, setNewOptionInputs] = useState<Record<string, string>>({});
  const [showAddField, setShowAddField] = useState(false);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<LeadFieldType>('select');
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldOptionsText, setNewFieldOptionsText] = useState('');
  const [addFieldError, setAddFieldError] = useState('');

  if (!config) {
    return null;
  }

  const updateField = (fieldKey: string, updater: (field: LeadFieldDefinition) => LeadFieldDefinition) => {
    onChange({
      ...config,
      fields: config.fields.map((f) => (f.fieldKey === fieldKey ? updater(f) : f)),
    });
  };

  const handleAddOption = (fieldKey: string) => {
    const rawLabel = (newOptionInputs[fieldKey] || '').trim();
    if (!rawLabel) return;
    const value = slugifyOptionValue(rawLabel) || `opt_${Date.now()}`;

    updateField(fieldKey, (field) => {
      const existing = field.options || [];
      const duplicate = existing.find(
        (o) => o.value === value || o.label.toLowerCase() === rawLabel.toLowerCase()
      );
      if (duplicate) {
        return {
          ...field,
          options: existing.map((o) =>
            o.value === duplicate.value ? { ...o, label: rawLabel, isActive: true } : o
          ),
        };
      }
      const nextOption: LeadFieldOption = {
        value,
        label: rawLabel,
        isActive: true,
        sortOrder: existing.length + 1,
      };
      return {
        ...field,
        options: [...existing, nextOption],
      };
    });

    setNewOptionInputs((prev) => ({ ...prev, [fieldKey]: '' }));
  };

  const handleToggleOption = (fieldKey: string, optionValue: string) => {
    updateField(fieldKey, (field) => ({
      ...field,
      options: (field.options || []).map((opt) =>
        opt.value === optionValue ? { ...opt, isActive: opt.isActive === false } : opt
      ),
    }));
  };

  const handleAddNewField = () => {
    const label = newFieldLabel.trim();
    if (!label) {
      setAddFieldError('Field label is required');
      return;
    }
    const baseKey = slugifyFieldKey(label) || `custom_field_${Date.now()}`;
    let fieldKey = baseKey;
    let suffix = 2;
    while (config.fields.some((f) => f.fieldKey.toLowerCase() === fieldKey.toLowerCase())) {
      fieldKey = `${baseKey}_${suffix}`;
      suffix += 1;
    }

    const parsedOptions: LeadFieldOption[] =
      newFieldType === 'select' || newFieldType === 'multiselect'
        ? newFieldOptionsText
            .split(',')
            .map((part) => part.trim())
            .filter(Boolean)
            .map((optLabel, idx) => ({
              value: slugifyOptionValue(optLabel) || `opt_${idx + 1}`,
              label: optLabel,
              isActive: true,
              sortOrder: idx + 1,
            }))
        : [];

    const createdField: LeadFieldDefinition = {
      fieldKey,
      label,
      fieldGroup: config.fieldGroups[0]?.id || 'additional-details',
      fieldType: newFieldType,
      isRequired: newFieldRequired,
      isActive: true,
      sortOrder: config.fields.length + 1,
      ...(parsedOptions.length > 0 ? { options: parsedOptions } : {}),
    };

    onChange({
      ...config,
      fields: [...config.fields, createdField],
    });

    setNewFieldLabel('');
    setNewFieldType('select');
    setNewFieldRequired(false);
    setNewFieldOptionsText('');
    setAddFieldError('');
    setShowAddField(false);
  };

  const handleRemoveField = (fieldKey: string) => {
    onChange({
      ...config,
      fields: config.fields.filter((f) => f.fieldKey !== fieldKey),
    });
  };

  return (
    <FormSection
      title="Customize Category Form Fields & Options"
      description="Rename fields for this brand, enable/require fields, or add new dropdown options and custom fields."
    >
      <div className="sm:col-span-2 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            <span className="font-medium text-foreground">{config.label}</span>
            <Badge variant="outline">{config.fields.length} fields</Badge>
            {isCustomized && <Badge variant="info">Brand Customized</Badge>}
          </div>
          <div className="flex items-center gap-2">
            {isCustomized && (
              <Button type="button" size="sm" variant="ghost" onClick={onReset}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Defaults
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowAddField((v) => !v)}
            >
              <Plus className="h-3.5 w-3.5" />
              Add Custom Field
            </Button>
          </div>
        </div>

        <div className="rounded-lg border border-info/30 bg-info-subtle/30 px-3.5 py-2 text-[11px] text-muted-foreground">
          Mandatory basic fields on every brand form: <strong className="text-foreground">Full Name, Email, Mobile Number, Address, Country, State</strong>.
        </div>

        {showAddField && (
          <div className="rounded-lg border border-primary/30 bg-card p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-foreground">New Category Field</span>
              <button
                type="button"
                aria-label="Close new field editor"
                onClick={() => setShowAddField(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField label="Field Name" htmlFor="brand-new-field-label" required error={addFieldError}>
                <Input
                  id="brand-new-field-label"
                  value={newFieldLabel}
                  onChange={(e) => {
                    setNewFieldLabel(e.target.value);
                    if (addFieldError) setAddFieldError('');
                  }}
                  placeholder="e.g., Monthly Turnover, Intake Year"
                />
              </FormField>

              <FormField label="Field Type" htmlFor="brand-new-field-type">
                <NativeSelect
                  id="brand-new-field-type"
                  value={newFieldType}
                  onChange={(e) => setNewFieldType(e.target.value as LeadFieldType)}
                >
                  {FIELD_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            </div>

            {(newFieldType === 'select' || newFieldType === 'multiselect') && (
              <FormField
                label="Dropdown Options (comma-separated)"
                htmlFor="brand-new-field-options"
              >
                <Input
                  id="brand-new-field-options"
                  value={newFieldOptionsText}
                  onChange={(e) => setNewFieldOptionsText(e.target.value)}
                  placeholder="Option 1, Option 2, Option 3"
                />
              </FormField>
            )}

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <Switch checked={newFieldRequired} onCheckedChange={setNewFieldRequired} />
                Mark field as required
              </label>
              <Button type="button" size="sm" onClick={handleAddNewField}>
                <Plus className="h-3.5 w-3.5" />
                Add Field
              </Button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-xs text-muted-foreground py-3">Loading category fields...</p>
        ) : (
          <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1">
            {config.fields.map((field) => {
              const supportsOptions = field.fieldType === 'select' || field.fieldType === 'multiselect';
              const options = field.options || [];

              return (
                <div
                  key={field.fieldKey}
                  className={`rounded-lg border p-3 space-y-2.5 ${
                    field.isActive === false ? 'border-border/60 bg-muted/20 opacity-70' : 'border-border bg-card'
                  }`}
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex-1 min-w-0">
                      <Label htmlFor={`cf-label-${field.fieldKey}`} className="sr-only">
                        Field label for {field.fieldKey}
                      </Label>
                      <Input
                        id={`cf-label-${field.fieldKey}`}
                        value={field.label}
                        onChange={(e) =>
                          updateField(field.fieldKey, (prev) => ({ ...prev, label: e.target.value }))
                        }
                        className="h-8 text-xs font-medium"
                        placeholder="Field display label"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs shrink-0">
                      <Badge variant="outline" className="text-[10px]">
                        {field.fieldType}
                      </Badge>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <Switch
                          checked={field.isRequired}
                          onCheckedChange={(checked) =>
                            updateField(field.fieldKey, (prev) => ({ ...prev, isRequired: checked }))
                          }
                        />
                        <span className="text-muted-foreground">Req</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <Switch
                          checked={field.isActive !== false}
                          onCheckedChange={(checked) =>
                            updateField(field.fieldKey, (prev) => ({ ...prev, isActive: checked }))
                          }
                        />
                        <span className="text-muted-foreground">On</span>
                      </label>
                      <button
                        type="button"
                        aria-label={`Remove ${field.label}`}
                        onClick={() => handleRemoveField(field.fieldKey)}
                        className="text-muted-foreground hover:text-destructive p-1"
                        title="Remove field from brand"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {supportsOptions && (
                    <div className="space-y-2 border-t border-border/60 pt-2">
                      {options.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {options.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => handleToggleOption(field.fieldKey, opt.value)}
                              title={opt.isActive === false ? 'Click to enable option' : 'Click to disable option'}
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                                opt.isActive === false
                                  ? 'border-border bg-muted text-muted-foreground line-through'
                                  : 'border-primary/30 bg-primary/5 text-foreground hover:bg-primary/10'
                              }`}
                            >
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex gap-2">
                        <Input
                          value={newOptionInputs[field.fieldKey] || ''}
                          onChange={(e) =>
                            setNewOptionInputs((prev) => ({
                              ...prev,
                              [field.fieldKey]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              e.stopPropagation();
                              handleAddOption(field.fieldKey);
                            }
                          }}
                          className="h-7 text-xs"
                          placeholder={`Add option to ${field.label || 'field'}...`}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2.5 text-xs shrink-0"
                          onClick={() => handleAddOption(field.fieldKey)}
                        >
                          <Plus className="h-3 w-3" />
                          Add Option
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </FormSection>
  );
}
