import React from 'react';
import { UploadCloud } from 'lucide-react';
import { Input, type InputProps } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export function FormError({ message, id }: { message?: string; id?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive mt-1">
      {message}
    </p>
  );
}

export function FormDescription({ children, id }: { children: React.ReactNode; id?: string }) {
  return (
    <p id={id} className="text-xs text-muted-foreground mt-1">
      {children}
    </p>
  );
}

export interface FormFieldProps {
  label: string;
  htmlFor?: string;
  required?: boolean;
  error?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required,
  error,
  description,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label htmlFor={htmlFor} required={required} error={Boolean(error)}>
        {label}
      </Label>
      {children}
      {description && !error && <FormDescription>{description}</FormDescription>}
      <FormError message={error} />
    </div>
  );
}

export interface FormSectionProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function FormSection({ title, description, children, className }: FormSectionProps) {
  return (
    <section className={cn('space-y-4 border-t border-border pt-5 first:border-t-0 first:pt-0', className)}>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export function FormActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end',
        className
      )}
    >
      {children}
    </div>
  );
}

export interface DateFieldProps extends Omit<InputProps, 'type'> {
  label?: string;
}

export const DateField = React.forwardRef<HTMLInputElement, DateFieldProps>(
  ({ className, ...props }, ref) => {
    return <Input ref={ref} type="date" className={className} {...props} />;
  }
);
DateField.displayName = 'DateField';

export interface FileUploaderProps {
  accept?: string;
  disabled?: boolean;
  loading?: boolean;
  label?: string;
  hint?: string;
  selectedFileName?: string;
  onFileSelect: (file: File) => void;
  className?: string;
}

export function FileUploader({
  accept,
  disabled = false,
  loading = false,
  label = 'Click to upload a file',
  hint,
  selectedFileName,
  onFileSelect,
  className,
}: FileUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);

  return (
    <div
      onClick={() => !disabled && !loading && inputRef.current?.click()}
      role="button"
      tabIndex={disabled || loading ? -1 : 0}
      onKeyDown={(e) => {
        if (!disabled && !loading && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 px-6 py-8 text-center transition-colors hover:border-primary/50 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        (disabled || loading) && 'cursor-not-allowed opacity-60',
        className
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled || loading}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onFileSelect(file);
            e.target.value = '';
          }
        }}
      />
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
        <UploadCloud className="h-5 w-5" aria-hidden="true" />
      </div>
      <p className="text-sm font-medium text-foreground">
        {loading ? 'Processing file...' : label}
      </p>
      {selectedFileName && (
        <p className="mt-1 text-xs font-medium text-primary">Selected: {selectedFileName}</p>
      )}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
