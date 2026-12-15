import React, { useCallback, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ToastContext, type ToastInput, type ToastItem, type ToastVariant } from './toast-context';

const variantStyles: Record<ToastVariant, string> = {
  default: 'border-border bg-card text-card-foreground',
  success: 'border-success/30 bg-card text-foreground',
  error: 'border-destructive/30 bg-card text-foreground',
  warning: 'border-warning/30 bg-card text-foreground',
  info: 'border-info/30 bg-card text-foreground',
};

const variantIcon: Record<ToastVariant, React.ReactNode> = {
  default: null,
  success: <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />,
  error: <AlertCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />,
  info: <Info className="h-4 w-4 text-info shrink-0 mt-0.5" />,
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = {
        id,
        variant: input.variant ?? 'default',
        durationMs: input.durationMs ?? 4000,
        title: input.title,
        description: input.description,
      };
      setToasts((prev) => [...prev.slice(-4), item]);
      if (item.durationMs && item.durationMs > 0) {
        window.setTimeout(() => dismiss(id), item.durationMs);
      }
      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      toast,
      dismiss,
      success: (title: string, description?: string) => toast({ title, description, variant: 'success' }),
      error: (title: string, description?: string) => toast({ title, description, variant: 'error' }),
      warning: (title: string, description?: string) => toast({ title, description, variant: 'warning' }),
      info: (title: string, description?: string) => toast({ title, description, variant: 'info' }),
    }),
    [toast, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[80] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map((item) => {
          const variant = item.variant ?? 'default';
          return (
            <div
              key={item.id}
              role="status"
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-lg border p-3.5 shadow-lg transition-all',
                variantStyles[variant]
              )}
            >
              {variantIcon[variant]}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
