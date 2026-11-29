import { Link } from 'react-router';

import { StatCard, type StatCardProps } from './StatCard';

/** A StatCard that opens the page behind the number. */
export function StatLink({ to, ...props }: StatCardProps & { to: string }) {
  return (
    <Link
      to={to}
      className="rounded-xl transition-shadow outline-none hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring"
    >
      <StatCard {...props} className="h-full" />
    </Link>
  );
}
