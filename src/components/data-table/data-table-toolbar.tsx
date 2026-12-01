"use client";

import { type ReactTable, type RowData } from "@tanstack/react-table";

import { DataTableFilters } from "@/components/data-table/data-table-filters";
import {
  type DataTableSortOption,
  DataTableSortOptions,
} from "@/components/data-table/data-table-sort-options";
import { DataTableViewOptions } from "@/components/data-table/data-table-view-options";
import { type DataTableFeatures } from "@/components/data-table/features";

interface DataTableToolbarProps<TData extends RowData> {
  table: ReactTable<DataTableFeatures, TData>;
  filters: string[];
  sortOptions?: DataTableSortOption[];
  hiddenColumnsOnMobile?: string[];
}

export function DataTableToolbar<TData extends RowData>({
  table,
  filters,
  sortOptions,
  hiddenColumnsOnMobile,
}: DataTableToolbarProps<TData>) {
  return (
    <div className="flex items-center justify-between">
      <DataTableFilters table={table} filters={filters} />
      <div className="ml-auto flex items-center gap-2">
        {sortOptions && (
          <DataTableSortOptions table={table} sortOptions={sortOptions} />
        )}
        <DataTableViewOptions
          table={table}
          hiddenColumnsOnMobile={hiddenColumnsOnMobile}
        />
      </div>
    </div>
  );
}
