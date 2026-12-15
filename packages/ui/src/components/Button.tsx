import * as React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';
export type ButtonSize = 'sm' | 'md';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'border-transparent bg-[#1D7775] text-white shadow-sm shadow-[#1D7775]/15 hover:bg-[#176765] active:bg-[#125957]',
  secondary: 'border-[#DCE5EA] bg-white text-[#29465B] shadow-sm hover:border-[#C7D5DE] hover:bg-[#F8FAFB]',
  danger: 'border-transparent bg-[#B54747] text-white shadow-sm hover:bg-[#9E3C3C]',
  ghost: 'border-transparent bg-transparent text-[#526779] hover:bg-[#F0F4F6] hover:text-[#203B52]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-8 rounded-lg px-3 py-1.5 text-xs',
  md: 'min-h-10 rounded-xl px-4 py-2 text-[13px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 border font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D7775] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading ? <span aria-hidden="true" className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" /> : null}
      {children}
    </button>
  );
}
