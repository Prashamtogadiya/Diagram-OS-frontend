/**
 * Skeleton — shadcn/ui loading placeholder.
 */
import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('animate-pulse rounded-md bg-accent', className)} {...props} />;
}

export { Skeleton };
