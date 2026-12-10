export function Card({ children, className = '' }) {
  return (
    <div className={`bg-white rounded-xl border border-secondary-200 shadow-sm overflow-visible ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return (
    <div className={`px-6 py-4 border-b border-secondary-200 ${className}`}>
      {children}
    </div>
  );
}

export function CardBody({ children, className = '' }) {
  return (
    <div className={`p-6 overflow-visible ${className}`}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className = '' }) {
  return (
    <div className={`px-6 py-4 border-t border-secondary-200 bg-secondary-50 rounded-b-xl ${className}`}>
      {children}
    </div>
  );
}