export const LIST_PAGE_SIZE = 50;

export function oneParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export function readPageParams(params: Record<string, string | string[] | undefined>) {
  const rawPage = Number(oneParam(params.page) || "1");
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : 1;
  return {
    page,
    all: oneParam(params.all) === "1",
    q: oneParam(params.q).trim(),
  };
}

export function pageWindow(total: number, page: number, all: boolean) {
  if (all) {
    return { page: 1, pages: 1, offset: 0, limit: null as number | null };
  }
  const pages = Math.max(1, Math.ceil(total / LIST_PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), pages);
  return {
    page: safePage,
    pages,
    offset: (safePage - 1) * LIST_PAGE_SIZE,
    limit: LIST_PAGE_SIZE,
  };
}

export function listHref(
  path: string,
  params: Record<string, string>,
  patch: Record<string, string | undefined> = {},
) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...params, ...patch })) {
    if (value) next.set(key, value);
  }
  const query = next.toString();
  return query ? `${path}?${query}` : path;
}

export function safeLike(value: string) {
  return value.replace(/[%_]/g, "").trim();
}
