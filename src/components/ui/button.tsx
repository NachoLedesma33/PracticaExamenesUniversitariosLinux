import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  children: ReactNode;
}

const variantClasses = {
  primary: 'bg-cyan-700 hover:bg-cyan-800 text-white shadow-sm',
  secondary: 'bg-[var(--hover-bg-sub)] hover:bg-[var(--card-sol-bg)] text-[var(--sidebar-fg)] border border-[var(--input-border)]',
  ghost: 'text-[var(--sidebar-fg-secondary)] hover:bg-[var(--hover-bg-sub)]',
  danger: 'bg-red-700 hover:bg-red-600 text-white',
};

const sizeClasses = {
  sm: 'px-2 py-1 text-xs',
  md: 'px-3 py-1.5 text-sm',
  lg: 'px-4 py-2 text-base',
};

export function Button({ variant = 'secondary', size = 'md', className = '', children, ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center gap-1.5 rounded-lg font-mono transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
