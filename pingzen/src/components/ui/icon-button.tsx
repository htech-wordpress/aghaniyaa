import * as React from 'react';
import { Button, type ButtonProps } from './button';
import { cn } from '@/lib/utils';

export interface IconButtonProps extends Omit<ButtonProps, 'size'> {
  'aria-label': string;
  size?: 'sm' | 'default' | 'lg';
}

const sizeClasses: Record<NonNullable<IconButtonProps['size']>, string> = {
  sm: 'h-8 w-8',
  default: 'h-9 w-9',
  lg: 'h-10 w-10',
};

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, size = 'default', variant = 'ghost', ...props }, ref) => (
    <Button
      ref={ref}
      variant={variant}
      size="icon"
      className={cn(sizeClasses[size], className)}
      {...props}
    />
  )
);
IconButton.displayName = 'IconButton';

export { IconButton };
