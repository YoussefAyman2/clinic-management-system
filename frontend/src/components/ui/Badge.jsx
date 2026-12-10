import { clsx } from 'clsx';

const variants = {
  success: 'bg-green-100 text-green-800',
  warning: 'bg-yellow-100 text-yellow-800',
  danger: 'bg-red-100 text-red-800',
  info: 'bg-blue-100 text-blue-800',
  secondary: 'bg-secondary-100 text-secondary-800',
  primary: 'bg-primary-100 text-primary-800',
};

export default function Badge({ children, variant = 'secondary', className = '', dot = false }) {
  return (
    <span className={clsx('inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium', variants[variant], className)}>
      {dot && <span className={clsx('w-1.5 h-1.5 rounded-full', {
        'bg-green-500': variant === 'success',
        'bg-yellow-500': variant === 'warning',
        'bg-red-500': variant === 'danger',
        'bg-blue-500': variant === 'info',
        'bg-secondary-500': variant === 'secondary',
        'bg-primary-500': variant === 'primary',
      })} />}
      {children}
    </span>
  );
}