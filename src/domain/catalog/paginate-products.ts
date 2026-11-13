export const CATALOG_PAGE_SIZE = 20;

export function paginateProducts<T>(products: T[], requestedPage: number) {
  const totalPages = Math.max(1, Math.ceil(products.length / CATALOG_PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, Number.isFinite(requestedPage) ? Math.trunc(requestedPage) : 1));
  const offset = (page - 1) * CATALOG_PAGE_SIZE;
  return {
    items: products.slice(offset, offset + CATALOG_PAGE_SIZE),
    page,
    totalPages,
    first: products.length ? offset + 1 : 0,
    last: Math.min(offset + CATALOG_PAGE_SIZE, products.length),
  };
}
