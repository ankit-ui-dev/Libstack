import React from 'react';
import { Button } from './ui/button';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';

interface PaginationProps {
  currentPage: number;
  totalRecords: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  pageSizeOptions?: number[];
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalRecords,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [5, 10, 25, 50],
}) => {
  const totalPages = Math.ceil(totalRecords / pageSize) || 1;

  // Handle boundary changes
  const handlePageChange = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      onPageChange(page);
    }
  };

  // Generate page numbers to show
  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      // Always show first page
      pages.push(1);

      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);

      if (currentPage <= 2) {
        end = 3;
      } else if (currentPage >= totalPages - 1) {
        start = totalPages - 2;
      }

      if (start > 2) {
        pages.push('...');
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push('...');
      }

      // Always show last page
      pages.push(totalPages);
    }

    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-4 px-2 border-t border-slate-100 bg-white rounded-b-2xl">
      <div className="flex items-center gap-4 text-xs text-slate-500 font-medium">
        <div className="flex items-center gap-1.5">
          <span>Show</span>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => {
              const newSize = Number(val);
              onPageSizeChange(newSize);
            }}
          >
            <SelectTrigger className="h-8 w-[70px] rounded-lg border-slate-200">
              <SelectValue placeholder={String(pageSize)} />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {pageSizeOptions.map((opt) => (
                <SelectItem key={opt} value={String(opt)}>
                  {opt}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span>per page</span>
        </div>
        <div className="h-4 w-px bg-slate-200 hidden sm:block" />
        <span>
          Showing <span className="font-semibold text-slate-700">{totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> to{' '}
          <span className="font-semibold text-slate-700">{Math.min(currentPage * pageSize, totalRecords)}</span> of{' '}
          <span className="font-semibold text-slate-700">{totalRecords}</span> records
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-lg border-slate-200"
          onClick={() => handlePageChange(1)}
          disabled={currentPage === 1}
        >
          <ChevronsLeft size={14} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-lg border-slate-200"
          onClick={() => handlePageChange(currentPage - 1)}
          disabled={currentPage === 1}
        >
          <ChevronLeft size={14} />
        </Button>

        <div className="flex items-center gap-1">
          {getPageNumbers().map((pg, idx) => {
            if (pg === '...') {
              return (
                <span key={`dots-${idx}`} className="px-2 text-slate-400 text-xs">
                  ...
                </span>
              );
            }
            const pageNum = pg as number;
            return (
              <Button
                key={`page-${pageNum}`}
                variant={currentPage === pageNum ? 'default' : 'outline'}
                className={`h-8 w-8 rounded-lg text-xs font-semibold ${
                  currentPage === pageNum
                    ? 'bg-primary text-white hover:bg-primary/90'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
                onClick={() => handlePageChange(pageNum)}
              >
                {pageNum}
              </Button>
            );
          })}
        </div>

        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-lg border-slate-200"
          onClick={() => handlePageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
        >
          <ChevronRight size={14} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8 rounded-lg border-slate-200"
          onClick={() => handlePageChange(totalPages)}
          disabled={currentPage === totalPages}
        >
          <ChevronsRight size={14} />
        </Button>
      </div>
    </div>
  );
};
