"use client";

import { unwrapAction } from '@/lib/unwrapAction';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import Link from 'next/link';
import { useState, useEffect, useCallback } from 'react';
import { getFilteredProducts, getProductCategories, deleteProduct } from '@/lib/actions/products';
import { AlertCircle, ChevronRight, FileUp, Package, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { getProductsAreaLabel, getProductNoun, showAvailabilityToggle } from '@/lib/productForm/businessTypeConfig';
import { inventoryModeLabel, isLowStock, lowStockLevel, stockOnHand } from '@/lib/products/availability';
import { thumbnailUrl } from '@/lib/utils/imageUrl';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Button, ButtonLink } from '@/components/ui/Button';
import { cn } from '@/lib/ui/cn';
import { rupees2 } from '@/lib/ui/format';

const ITEMS_PER_PAGE = 20;

/** One row of the list, exactly as the server action returns it. */
type ProductRow = Awaited<ReturnType<typeof getFilteredProducts>>['products'][number];

// Plain words for the stored productType values.
const TYPE_LABEL: Record<string, string> = { SIMPLE: 'Fixed price', VARIANT: 'Sizes', COMBO: 'Combo', SERVICE: 'Service' };

export default function ProductsListClient({ businessType, initialLowStock = false }: { businessType: string | null; initialLowStock?: boolean }) {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const confirm = useConfirm();
  const [searchInput, setSearchInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  // The dashboard's "Low stock" card links here with ?lowStock=true; that used to be ignored.
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStock);
  const [categories, setCategories] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const areaLabel = getProductsAreaLabel(businessType);
  const productNoun = getProductNoun(businessType);
  const noun = productNoun.toLowerCase();
  const showAvailability = showAvailabilityToggle(businessType);

  // Search waits for a short pause in typing instead of querying the database on every key.
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const results = await getFilteredProducts(searchTerm, categoryFilter, lowStockOnly, page, ITEMS_PER_PAGE);
      setProducts(results.products);
      setTotal(results.total);
    } catch (error) {
      console.error('Error fetching products:', error);
      setFetchError(`Couldn't load your ${noun}s.`);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, categoryFilter, lowStockOnly, page, noun]);

  useEffect(() => {
    getProductCategories()
      .then(setCategories)
      .catch((error) => console.error('Error fetching categories:', error));
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, categoryFilter, lowStockOnly]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);
  const filtered = Boolean(searchTerm || categoryFilter || lowStockOnly);

  const clearFilters = () => {
    setSearchInput('');
    setSearchTerm('');
    setCategoryFilter('');
    setLowStockOnly(false);
  };

  const handleDelete = async (productId: string, productName: string) => {
    if (!(await confirm({ title: `Delete "${productName}"?`, message: 'This can\'t be undone.', confirmLabel: 'Delete', tone: 'danger' }))) return;
    setDeleteError(null);
    setDeletingId(productId);
    try {
      unwrapAction(await deleteProduct(productId));
      await fetchProducts();
    } catch (error: any) {
      setDeleteError(error?.message || `Couldn't delete this ${noun}.`);
    } finally {
      setDeletingId(null);
    }
  };

  const fieldClass = 'h-10 rounded-lg border border-gray-300 bg-white text-sm text-gray-900 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20';

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title={areaLabel}
        description={loading && total === 0 ? '\u00a0' : `${total} ${noun}${total !== 1 ? 's' : ''}${filtered ? ' match your filters' : ''}`}
        actions={
          <>
            {/* Onboarding: a whole menu from a spreadsheet or the starter menu (docs/ONBOARDING.md). */}
            {businessType === 'CAFE' && (
              <ButtonLink href="/products/import" variant="outline" icon={<FileUp className="h-4 w-4" aria-hidden />}>
                Import menu
              </ButtonLink>
            )}
            <ButtonLink href="/products/add" icon={<Plus className="h-4 w-4" aria-hidden />}>
              Add {noun}
            </ButtonLink>
          </>
        }
      />

      <Card className="mb-5 p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Search {noun}s</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name or barcode"
              className={cn(fieldClass, 'w-full pl-9 pr-3')}
            />
          </label>
          <div className="flex gap-3">
            <label className="flex-1 md:flex-none">
              <span className="sr-only">Category</span>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className={cn(fieldClass, 'w-full pl-3 pr-8 md:w-48')}>
                <option value="">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setLowStockOnly((v) => !v)}
              aria-pressed={lowStockOnly}
              className={cn(
                'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors',
                lowStockOnly ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', lowStockOnly ? 'bg-amber-500' : 'bg-gray-300')} aria-hidden />
              Low stock only
            </button>
          </div>
          {filtered && (
            <Button variant="ghost" onClick={clearFilters} icon={<X className="h-4 w-4" aria-hidden />}>
              Clear
            </Button>
          )}
        </div>
      </Card>

      {deleteError && (
        <div role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p className="flex-1">{deleteError}</p>
          <button onClick={() => setDeleteError(null)} aria-label="Dismiss" className="text-red-500 hover:text-red-700">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div role="status" aria-label={`Loading ${noun}s`} className="divide-y divide-gray-100">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-4 px-5 py-4">
                <Skeleton className="h-12 w-12 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
                <Skeleton className="h-4 w-16" />
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <EmptyState
            icon={<AlertCircle className="h-6 w-6 text-red-500" aria-hidden />}
            title={fetchError}
            description="Check your internet connection and try again."
            action={<Button onClick={fetchProducts}>Try again</Button>}
          />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package className="h-6 w-6" aria-hidden />}
            title={filtered ? `No ${noun}s match these filters` : `No ${noun}s yet`}
            description={filtered ? 'Try another search or category.' : `Add your first ${noun} to start billing.`}
            action={
              filtered ? (
                <Button variant="outline" size="sm" onClick={clearFilters}>Clear filters</Button>
              ) : (
                <div className="flex flex-wrap justify-center gap-2">
                  <ButtonLink href="/products/add" size="sm" icon={<Plus className="h-4 w-4" aria-hidden />}>Add {noun}</ButtonLink>
                  {businessType === 'CAFE' && <ButtonLink href="/products/import" size="sm" variant="outline" icon={<FileUp className="h-4 w-4" aria-hidden />}>Import a menu</ButtonLink>}
                </div>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-gray-100">
            {products.map((product) => (
              <li key={product.id} className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-gray-50/70 sm:gap-4 sm:px-5">
                <Link href={`/products/${product.id}`} className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
                  <Thumb product={product} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="line-clamp-2 break-words font-semibold text-gray-900 group-hover:text-primary-700 sm:line-clamp-1">{product.name}</span>
                      {showAvailability && product.isAvailable === false && <Badge tone="neutral">Unavailable</Badge>}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                      {product.category && <span>{product.category}</span>}
                      {product.category && <span aria-hidden>·</span>}
                      <span>{TYPE_LABEL[product.productType || 'SIMPLE'] ?? product.productType}</span>
                      {product.barcode && (
                        <>
                          <span aria-hidden>·</span>
                          <span className="font-mono">{product.barcode}</span>
                        </>
                      )}
                    </p>
                    {/* Phones: price sits under the name so the name gets the full width. */}
                    <p className="mt-1 text-sm font-semibold tabular-nums text-gray-900 sm:hidden">{priceLabel(product)}</p>
                    {/* Stock on its own line below md, in a column from md up. */}
                    <div className="mt-1.5 md:hidden"><StockInfo product={product} /></div>
                  </div>
                  <div className="hidden w-44 shrink-0 md:block"><StockInfo product={product} /></div>
                  <div className="hidden w-24 shrink-0 text-right sm:block">
                    <Price product={product} />
                  </div>
                </Link>
                <div className="flex shrink-0 items-center">
                  <Link
                    href={`/products/${product.id}/edit`}
                    aria-label={`Edit ${product.name}`}
                    className="hidden h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700 sm:flex"
                  >
                    <Pencil className="h-4 w-4" aria-hidden />
                  </Link>
                  <button
                    onClick={() => handleDelete(product.id, product.name)}
                    disabled={deletingId === product.id}
                    aria-label={`Delete ${product.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                  <ChevronRight className="hidden h-4 w-4 text-gray-300 sm:block" aria-hidden />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {totalPages > 1 && !loading && (
        <nav aria-label="Pagination" className="mt-5 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-sm text-gray-500">
            Showing <span className="font-medium text-gray-900">{(page - 1) * ITEMS_PER_PAGE + 1}</span>–
            <span className="font-medium text-gray-900">{Math.min(page * ITEMS_PER_PAGE, total)}</span> of{' '}
            <span className="font-medium text-gray-900">{total}</span>
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
            <span className="px-1 text-sm tabular-nums text-gray-500">{page} / {totalPages}</span>
            <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>Next</Button>
          </div>
        </nav>
      )}
    </div>
  );
}

function Thumb({ product }: { product: ProductRow }) {
  if (product.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- Cloudinary already serves a resized thumbnail
      <img src={thumbnailUrl(product.imageUrl, 96)} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-xl bg-gray-100 object-cover" />
    );
  }
  return (
    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-cream font-display text-lg font-semibold text-[#80543d]">
      {product.name?.trim()?.charAt(0)?.toUpperCase() || '?'}
    </span>
  );
}

function variantPrices(product: ProductRow): number[] {
  return (product.variants ?? []).map((v) => v.salePrice).filter((n): n is number => typeof n === 'number');
}

/** One-line price for the phone layout: "₹110.00", or "from ₹160.00 · 2 sizes". */
function priceLabel(product: ProductRow): string {
  if (product.productType === 'VARIANT') {
    const prices = variantPrices(product);
    const sizes = `${product.variants?.length || 0} sizes`;
    return prices.length ? `from ${rupees2(Math.min(...prices))} · ${sizes}` : sizes;
  }
  return rupees2(product.salePrice);
}

function Price({ product }: { product: ProductRow }) {
  if (product.productType === 'VARIANT') {
    const prices = variantPrices(product);
    return (
      <>
        <p className="text-sm font-semibold tabular-nums text-gray-900">{prices.length ? `from ${rupees2(Math.min(...prices))}` : '—'}</p>
        <p className="text-xs text-gray-500">{product.variants?.length || 0} sizes</p>
      </>
    );
  }
  return (
    <>
      <p className="text-sm font-semibold tabular-nums text-gray-900">{rupees2(product.salePrice)}</p>
      {product.mrp > product.salePrice && <p className="text-xs tabular-nums text-gray-400 line-through">{rupees2(product.mrp)}</p>}
    </>
  );
}

// Same stock rules as the dashboard (lib/products/availability.ts): a product with sizes is judged
// by its lowest size and shows the units across all sizes.
function StockInfo({ product }: { product: ProductRow }) {
  if (product.productType === 'SERVICE' || product.productType === 'COMBO') {
    return <span className="text-xs text-gray-400">No stock tracking</span>;
  }
  if (product.inventoryMode && product.inventoryMode !== 'INVENTORY_MANAGED') {
    return (
      <span className="flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
        <Badge tone="info">{inventoryModeLabel(product.inventoryMode, product.autoRefillQuantity)}</Badge>
        {product.inventoryMode === 'AUTO_REFILL' && <span>{product.stock} {product.unit || 'pcs'} left today</span>}
      </span>
    );
  }
  const low = isLowStock(product);
  const out = (lowStockLevel(product) ?? 1) <= 0;
  const critical = low && (lowStockLevel(product) ?? 0) <= 5;
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className={cn('font-semibold tabular-nums', out || critical ? 'text-red-700' : low ? 'text-amber-800' : 'text-gray-700')}>
        {stockOnHand(product)} {product.unit || 'pcs'}
      </span>
      {low && <Badge tone={out || critical ? 'danger' : 'warning'} dot>{out ? 'Out of stock' : critical ? 'Very low' : 'Low stock'}</Badge>}
    </span>
  );
}
