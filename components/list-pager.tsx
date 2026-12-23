import Link from "next/link";
import { Button } from "@/components/ui/button";
import { listHref } from "@/lib/list-page";

export function ListPager({
  path,
  params,
  page,
  pages,
  total,
  shown,
  all,
}: {
  path: string;
  params: Record<string, string>;
  page: number;
  pages: number;
  total: number;
  shown: number;
  all: boolean;
}) {
  const from = total === 0 ? 0 : all ? 1 : (page - 1) * 50 + 1;
  const to = all ? total : Math.min(total, (page - 1) * 50 + shown);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <p>
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        {all ? (
          <Button asChild size="sm" variant="outline">
            <Link href={listHref(path, params, { all: undefined, page: "1" })}>Show pages</Link>
          </Button>
        ) : (
          <>
            {page <= 1 ? (
              <Button size="sm" variant="outline" disabled>
                Previous
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link href={listHref(path, params, { page: String(page - 1) })}>Previous</Link>
              </Button>
            )}
            <span>
              {page} / {pages}
            </span>
            {page >= pages ? (
              <Button size="sm" variant="outline" disabled>
                Next
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link href={listHref(path, params, { page: String(page + 1) })}>Next</Link>
              </Button>
            )}
            <Button asChild size="sm" variant="ghost">
              <Link href={listHref(path, params, { all: "1", page: undefined })}>Show all</Link>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
