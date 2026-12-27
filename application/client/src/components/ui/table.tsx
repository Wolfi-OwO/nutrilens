import * as React from 'react';
import { cn } from '@/lib/utils';

export const Table = React.forwardRef<
    HTMLTableElement,
    React.TableHTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
    <div className="w-full overflow-x-auto">
        <table ref={ref} className={cn('w-full caption-bottom text-sm', className)} {...props} />
    </div>
));
Table.displayName = 'Table';

export const TableHeader = React.forwardRef<
    HTMLTableSectionElement,
    React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
    <thead ref={ref} className={cn('border-b border-border', className)} {...props} />
));
TableHeader.displayName = 'TableHeader';

export const TableBody = React.forwardRef<
    HTMLTableSectionElement,
    React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
    <tbody ref={ref} className={cn('divide-y divide-border', className)} {...props} />
));
TableBody.displayName = 'TableBody';

export const TableRow = React.forwardRef<
    HTMLTableRowElement,
    React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
    <tr ref={ref} className={cn('transition-colors hover:bg-muted/50', className)} {...props} />
));
TableRow.displayName = 'TableRow';

export const TableHead = React.forwardRef<
    HTMLTableCellElement,
    React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
    <th
        ref={ref}
        // aria-sort is styled if present, not assumed: a plain header never
        // gets a pointer cursor it can't act on. `[&[aria-sort]]` matches any
        // value including "none" (sortable, not currently sorted) for the
        // hover affordance; the active column (ascending/descending) also
        // brightens to text-foreground so it reads at a glance in a dense
        // table without a second icon-only indicator.
        className={cn(
            'h-11 pointer-coarse:min-h-[44px] px-3 text-left align-middle text-xs font-semibold text-muted-foreground transition-colors [&[aria-sort]]:cursor-pointer [&[aria-sort]]:select-none [&[aria-sort]]:hover:text-foreground aria-[sort=ascending]:text-foreground aria-[sort=descending]:text-foreground',
            className,
        )}
        {...props}
    />
));
TableHead.displayName = 'TableHead';

export const TableCell = React.forwardRef<
    HTMLTableCellElement,
    React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
    <td ref={ref} className={cn('px-3 py-3 align-middle', className)} {...props} />
));
TableCell.displayName = 'TableCell';
