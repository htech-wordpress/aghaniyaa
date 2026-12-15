import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';

export interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  debounceMs?: number;
  className?: string;
  disabled?: boolean;
}

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search...',
  label = 'Search',
  debounceMs = 0,
  className,
  disabled,
}: SearchInputProps) {
  const [localValue, setLocalValue] = useState(value);
  const debounced = useDebounce(localValue, debounceMs);

  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  useEffect(() => {
    if (debounceMs > 0 && debounced !== value) {
      onChange(debounced);
    }
  }, [debounced, debounceMs, onChange, value]);

  const handleInputChange = (next: string) => {
    setLocalValue(next);
    if (debounceMs <= 0) {
      onChange(next);
    }
  };

  const handleClear = () => {
    setLocalValue('');
    onChange('');
  };

  return (
    <div className={cn('relative w-full', className)}>
      <Input
        type="search"
        value={localValue}
        onChange={(e) => handleInputChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        disabled={disabled}
        leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
        rightElement={
          localValue ? (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : undefined
        }
      />
    </div>
  );
}
