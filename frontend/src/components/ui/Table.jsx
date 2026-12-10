import { clsx } from 'clsx';

export function Table({ className = '', children, ...props }) {
  return (
    <div className={clsx('table-container', className)}>
      <table className={clsx('table', className)} {...props}>
        {children}
      </table>
    </div>
  );
}

export function TableHeader({ children, className = '', ...props }) {
  return (
    <thead className={clsx(className)} {...props}>
      {children}
    </thead>
  );
}

export function TableBody({ children, className = '', ...props }) {
  return (
    <tbody className={clsx('divide-y divide-secondary-100', className)} {...props}>
      {children}
    </tbody>
  );
}

export function TableRow({ children, className = '', hover = true, ...props }) {
  return (
    <tr className={clsx(hover && 'hover:bg-secondary-50', className)} {...props}>
      {children}
    </tr>
  );
}

export function TableHead({ children, className = '', align = 'right', ...props }) {
  return (
    <th className={clsx('table-th', align === 'center' && 'text-center', align === 'left' && 'text-left', className)} {...props}>
      {children}
    </th>
  );
}

export function TableCell({ children, className = '', align = 'right', ...props }) {
  return (
    <td className={clsx('table-td', align === 'center' && 'text-center', align === 'left' && 'text-left', className)} {...props}>
      {children}
    </td>
  );
}

export function TableFooter({ children, className = '', ...props }) {
  return (
    <tfoot className={clsx('bg-secondary-50', className)} {...props}>
      {children}
    </tfoot>
  );
}