"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./button";
import { Pagination, PaginationContent, PaginationItem, PaginationEllipsis } from "./pagination";
import { paginationRange } from "@/lib/ui";
export function PagePagination({
  page,
  totalPages,
  onPageChange,
  language = "en",
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  language?: "en" | "my";
}) {
  const total = Math.max(1, Math.trunc(Number.isFinite(totalPages) ? totalPages : 1)),
    current = Math.min(total, Math.max(1, Math.trunc(Number.isFinite(page) ? page : 1))),
    my = language === "my";
  return (
    <Pagination aria-label={my ? "စာမျက်နှာ ရွေးချယ်ရန်" : "Page navigation"}>
      <PaginationContent>
        <PaginationItem>
          <Button
            variant="outline"
            size="icon"
            disabled={current === 1}
            onClick={() => onPageChange(current - 1)}
            aria-label={my ? "ယခင်စာမျက်နှာ" : "Previous page"}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
        </PaginationItem>
        {paginationRange(current, total).map((item, index) => (
          <PaginationItem key={`${item}-${index}`}>
            {item === "ellipsis" ? (
              <PaginationEllipsis />
            ) : (
              <Button
                variant={item === current ? "default" : "ghost"}
                size="icon"
                aria-current={item === current ? "page" : undefined}
                aria-label={`${my ? "စာမျက်နှာ" : "Page"} ${item}`}
                onClick={() => onPageChange(item)}
              >
                {new Intl.NumberFormat(my ? "my-MM" : "en-US").format(item)}
              </Button>
            )}
          </PaginationItem>
        ))}
        <PaginationItem>
          <Button
            variant="outline"
            size="icon"
            disabled={current === total}
            onClick={() => onPageChange(current + 1)}
            aria-label={my ? "နောက်စာမျက်နှာ" : "Next page"}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
