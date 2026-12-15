import { useState } from 'react';
import { ChevronDown, ChevronUp, FileSpreadsheet, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { FileUploader, FormField } from '@/components/shared';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, NativeSelect } from '@/components/ui';
import { downloadDemoCSVTemplate } from '@/lib/demo_template';
import type { IndustryCategoryConfig } from '@/lib/industryConfig';
import {
  IMPORT_FIELD_DEFINITIONS,
  VALID_LEAD_CATEGORIES,
  type ColumnMapping,
  type ImportFieldKey,
  type ParsedSpreadsheet,
} from '@/lib/leadImport';
import type { LeadCategory } from '@/lib/storage';

interface ImportUploadStepProps {
  parsedFile: ParsedSpreadsheet | null;
  parsing: boolean;
  parseError: string | null;
  mapping: ColumnMapping;
  defaultCategory: LeadCategory;
  defaultSource: string;
  industryConfig?: IndustryCategoryConfig | null;
  onFileSelect: (file: File) => void;
  onResetFile: () => void;
  onMappingChange: (field: ImportFieldKey, columnIndex: number | undefined) => void;
  onDefaultCategoryChange: (category: LeadCategory) => void;
  onDefaultSourceChange: (source: string) => void;
}

const SOURCE_OPTIONS = [
  'Manual Import',
  'Website Leads',
  'Referral',
  'Channel Partner',
  'Campaign',
];

export function ImportUploadStep({
  parsedFile,
  parsing,
  parseError,
  mapping,
  defaultCategory,
  defaultSource,
  industryConfig,
  onFileSelect,
  onResetFile,
  onMappingChange,
  onDefaultCategoryChange,
  onDefaultSourceChange,
}: ImportUploadStepProps) {
  const [showMapping, setShowMapping] = useState(false);

  const mappedFieldCount = Object.values(mapping).filter((v) => v !== undefined && v >= 0).length;

  const primaryOptions =
    industryConfig?.fields.find((f) => f.fieldKey === industryConfig.primaryTypeFieldKey)?.options ||
    [];

  const handleDownloadTemplate = () => {
    if (!industryConfig) {
      downloadDemoCSVTemplate();
      return;
    }
    const headers = [
      'Full Name',
      'Email',
      'Mobile',
      'City',
      'State',
      'Assigned Agent',
      ...(industryConfig.subcategories.length > 0 ? ['Subcategory'] : []),
      ...industryConfig.fields.filter((f) => f.isActive !== false).map((f) => f.label),
    ];
    const row1 = [
      'Aarav Sharma',
      'aarav@example.com',
      '9876543210',
      'Mumbai',
      'Maharashtra',
      '',
      ...(industryConfig.subcategories.length > 0 ? [industryConfig.subcategories[0].label] : []),
      ...industryConfig.fields
        .filter((f) => f.isActive !== false)
        .map((f) =>
          f.options && f.options.length > 0
            ? f.options[0].value
            : f.fieldType === 'currency' || f.fieldType === 'number'
              ? f.placeholder || '500000'
              : f.placeholder || 'Sample Value'
        ),
    ];
    const csv = [headers.join(','), row1.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${industryConfig.categoryId}_leads_template.csv`;
    link.click();
    window.URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
        <div>
          <CardTitle className="text-base">1. Upload Spreadsheet &amp; Field Mapping</CardTitle>
          <CardDescription>
            Supports CSV, XLSX, and XLS files. Include an optional Assigned Agent column (ID, Email, or Name).
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadTemplate}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download Demo CSV
          </Button>
          {parsedFile && (
            <Button type="button" variant="ghost" size="sm" onClick={onResetFile}>
              <RotateCcw className="h-4 w-4" />
              Clear File
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-6 space-y-5">
        <FileUploader
          accept=".csv,text/csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          loading={parsing}
          label="Click to upload CSV or Excel (.xlsx / .xls) file"
          hint="First row must contain column headers (Full Name, Mobile, Email, Loan Type, Amount, Assigned Agent, etc.)"
          selectedFileName={parsedFile?.fileName}
          onFileSelect={onFileSelect}
        />

        {parseError && (
          <div
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {parseError}
          </div>
        )}

        {parsedFile && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{parsedFile.fileType.toUpperCase()}</Badge>
                <span className="text-sm font-medium text-foreground">{parsedFile.fileName}</span>
                <span className="text-xs text-muted-foreground">
                  • {parsedFile.rows.length} rows • {parsedFile.headers.length} columns detected • {mappedFieldCount} mapped
                </span>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMapping((prev) => !prev)}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Column Mapping</span>
                {showMapping ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Default Lead Source"
                htmlFor="import-default-source"
                description="Used when a row does not specify a Source column."
              >
                <NativeSelect
                  id="import-default-source"
                  value={defaultSource}
                  onChange={(e) => onDefaultSourceChange(e.target.value)}
                >
                  {SOURCE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>

              <FormField
                label="Fallback Lead Category"
                htmlFor="import-default-category"
                description="Applied if a row omits or has an unrecognized Category."
              >
                <NativeSelect
                  id="import-default-category"
                  value={defaultCategory}
                  onChange={(e) => onDefaultCategoryChange(e.target.value as LeadCategory)}
                >
                  {primaryOptions.length > 0
                    ? primaryOptions
                        .filter((o) => o.isActive !== false)
                        .map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))
                    : VALID_LEAD_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                </NativeSelect>
              </FormField>
            </div>

            {showMapping && (
              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Spreadsheet Column Mapping
                  </p>
                  <span className="text-xs text-muted-foreground">
                    Match your file headers to CRM fields
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {IMPORT_FIELD_DEFINITIONS.map((field) => {
                    const currentValue = mapping[field.key] !== undefined ? String(mapping[field.key]) : '-1';
                    return (
                      <div key={field.key} className="space-y-1">
                        <label
                          htmlFor={`map-${field.key}`}
                          className="block text-xs font-medium text-foreground"
                        >
                          {field.label}
                          {field.required && <span className="text-destructive ml-0.5">*</span>}
                        </label>
                        <NativeSelect
                          id={`map-${field.key}`}
                          value={currentValue}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onMappingChange(field.key, val >= 0 ? val : undefined);
                          }}
                        >
                          <option value="-1">— Not mapped —</option>
                          {parsedFile.headers.map((header, idx) => (
                            <option key={`${header}-${idx}`} value={String(idx)}>
                              {header || `Column ${idx + 1}`}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
