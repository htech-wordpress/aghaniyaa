import * as React from 'react';
import { cn } from '@/lib/utils';

interface RadioGroupContextValue {
  name: string;
  value?: string;
  onValueChange?: (val: string) => void;
  disabled?: boolean;
}

const RadioGroupContext = React.createContext<RadioGroupContextValue>({ name: '' });

export interface RadioGroupProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  disabled?: boolean;
}

const RadioGroup = React.forwardRef<HTMLDivElement, RadioGroupProps>(
  ({ className, value, onValueChange, name, disabled, children, ...props }, ref) => {
    const generatedId = React.useId();
    const groupName = name || generatedId;
    return (
      <RadioGroupContext.Provider value={{ name: groupName, value, onValueChange, disabled }}>
        <div ref={ref} role="radiogroup" className={cn('grid gap-2', className)} {...props}>
          {children}
        </div>
      </RadioGroupContext.Provider>
    );
  }
);
RadioGroup.displayName = 'RadioGroup';

export interface RadioGroupItemProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  value: string;
}

const RadioGroupItem = React.forwardRef<HTMLInputElement, RadioGroupItemProps>(
  ({ className, value, disabled, ...props }, ref) => {
    const ctx = React.useContext(RadioGroupContext);
    const isDisabled = disabled ?? ctx.disabled;
    const isChecked = ctx.value !== undefined ? ctx.value === value : props.checked;

    return (
      <label className={cn('relative inline-flex items-center justify-center', isDisabled && 'opacity-50')}>
        <input
          ref={ref}
          type="radio"
          name={ctx.name}
          value={value}
          checked={isChecked}
          disabled={isDisabled}
          onChange={(e) => {
            props.onChange?.(e);
            if (e.target.checked) ctx.onValueChange?.(value);
          }}
          className="peer sr-only"
          {...props}
        />
        <span
          aria-hidden="true"
          className={cn(
            'flex h-4 w-4 items-center justify-center rounded-full border border-input bg-background shadow-xs transition-colors',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1',
            isChecked && 'border-primary',
            className
          )}
        >
          {isChecked && <span className="h-2 w-2 rounded-full bg-primary" />}
        </span>
      </label>
    );
  }
);
RadioGroupItem.displayName = 'RadioGroupItem';

export { RadioGroup, RadioGroupItem };
