import React from 'react';
import { cn } from '@/lib/utils';

export interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  maxWidth?: 'lg' | 'xl' | '2xl' | 'full';
}

const maxWidthClasses: Record<NonNullable<PageContainerProps['maxWidth']>, string> = {
  lg: 'max-w-5xl',
  xl: 'max-w-7xl',
  '2xl': 'max-w-[90rem]',
  full: 'max-w-full',
};

export function PageContainer({
  children,
  className,
  maxWidth = 'xl',
  ...props
}: PageContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full space-y-6', maxWidthClasses[maxWidth], className)}
      {...props}
    >
      {children}
    </div>
  );
}
