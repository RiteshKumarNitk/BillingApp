import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth/nextauth';
import { Package, Barcode, Tag, Calendar, AlertTriangle, ArrowLeft, Pencil, DollarSign, Box } from 'lucide-react';
import ProductBarcode from './ProductBarcode';
import { getProductNoun } from '@/lib/productForm/businessTypeConfig';
import { inventoryModeLabel, isLowStock as productIsLowStock, lowStockLevel, stockOnHand } from '@/lib/products/availability';

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: productId } = await params;

  const session = await getServerSession(authOptions);
  if (!session?.user?.tenantId) {
    redirect('/auth/login');
  }

  const [product, tenant] = await Promise.all([
    prisma.product.findUnique({
      where: { id: productId, tenantId: session.user.tenantId },
      include: {
        variants: true,
        batches: true,
        serials: true
      }
    }),
    prisma.tenant.findUnique({ where: { id: session.user.tenantId }, select: { businessType: true } }),
  ]);

  if (!product) notFound();

  const productNoun = getProductNoun(tenant?.businessType ?? null);

  const formatDate = (date: Date | null | undefined) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const margin = product.purchasePrice > 0 ? ((product.salePrice - product.purchasePrice) / product.purchasePrice * 100) : null;
  // Only items that track stock get a reorder warning (see lowStockLevel); a variant product's
  // level is its lowest variant, and its stock on hand is the sum of its variants.
  const isLowStock = productIsLowStock(product);
  const isCritical = isLowStock && (lowStockLevel(product) ?? 0) <= 5;
  const tracksStock = product.productType !== 'SERVICE' && product.productType !== 'COMBO';
  const modeManaged = (product.inventoryMode ?? 'INVENTORY_MANAGED') === 'INVENTORY_MANAGED';

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/products" className="p-2 rounded-full hover:bg-gray-100 text-gray-500 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{productNoun} Details</p>
          </div>
        </div>
        <Link
          href={`/products/${product.id}/edit`}
          className="inline-flex items-center gap-2 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors text-sm font-medium shadow-sm"
        >
          <Pencil className="w-4 h-4" />
          Edit {productNoun}
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary-600" />
              Pricing
            </h2>
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Purchase Price</p>
                <p className="text-xl font-bold text-gray-900">₹{product.purchasePrice.toFixed(2)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">MRP</p>
                <p className="text-xl font-bold text-gray-900">₹{product.mrp.toFixed(2)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 text-center">
                <p className="text-xs text-gray-500 mb-1">Sale Price</p>
                <p className="text-xl font-bold text-green-600">₹{product.salePrice.toFixed(2)}</p>
              </div>
            </div>
            {margin !== null && (
              <div className="mt-4 flex items-center gap-2 text-sm">
                <span className="text-gray-500">Margin:</span>
                <span className={`font-semibold ${margin >= 20 ? 'text-green-600' : margin >= 10 ? 'text-amber-600' : 'text-red-600'}`}>
                  {margin.toFixed(1)}%
                </span>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Box className="w-5 h-5 text-primary-600" />
              Inventory
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Current Stock</p>
                {!tracksStock || product.inventoryMode === 'ALWAYS_AVAILABLE' ? (
                  <p className="text-lg font-bold text-gray-900">
                    {tracksStock ? inventoryModeLabel(product.inventoryMode, product.autoRefillQuantity) : 'Not tracked'}
                  </p>
                ) : (
                  <p className={`text-2xl font-bold flex items-center gap-2 ${
                    isCritical ? 'text-red-600' : isLowStock ? 'text-amber-600' : 'text-green-600'
                  }`}>
                    {stockOnHand(product)} {product.unit || 'pcs'}
                    {isCritical && <AlertTriangle className="w-5 h-5" />}
                  </p>
                )}
                {product.inventoryMode === 'AUTO_REFILL' && (
                  <p className="text-xs mt-1 text-gray-500">{inventoryModeLabel(product.inventoryMode, product.autoRefillQuantity)}</p>
                )}
                {product.productType === 'VARIANT' && product.variants.length > 0 && modeManaged && (
                  <p className="text-xs mt-1 text-gray-500">Across {product.variants.length} variants</p>
                )}
                {isLowStock && (
                  <p className={`text-xs mt-1 font-medium ${isCritical ? 'text-red-600' : 'text-amber-600'}`}>
                    {isCritical ? 'CRITICAL - Reorder immediately' : `Low stock (min: ${product.minStockThreshold})`}
                  </p>
                )}
              </div>
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-500 mb-1">Min Stock Threshold</p>
                <p className="text-2xl font-bold text-gray-900">{tracksStock && modeManaged ? product.minStockThreshold : '—'}</p>
              </div>
            </div>
          </div>

          {/* Complex Inventory Details */}
          {product.variants?.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Selling Variants</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 text-gray-900 font-medium">
                    <tr>
                      <th className="px-4 py-3 rounded-l-xl">Variant Name</th>
                      <th className="px-4 py-3">Sale Price</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3 rounded-r-xl">Barcode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {product.variants.map((v: any) => (
                      <tr key={v.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-medium text-gray-900">{v.name}</td>
                        <td className="px-4 py-3">₹{v.salePrice.toFixed(2)}</td>
                        <td className="px-4 py-3">{product.inventoryMode === 'ALWAYS_AVAILABLE' ? '—' : v.stock}</td>
                        <td className="px-4 py-3 text-gray-400 font-mono text-xs">{v.barcode || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {product.batches?.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Batches</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 text-gray-900 font-medium">
                    <tr>
                      <th className="px-4 py-3 rounded-l-xl">Batch No.</th>
                      <th className="px-4 py-3">Stock</th>
                      <th className="px-4 py-3">Mfg Date</th>
                      <th className="px-4 py-3 rounded-r-xl">Exp Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {product.batches.map((b: any) => (
                      <tr key={b.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-medium text-gray-900">{b.batchNumber}</td>
                        <td className="px-4 py-3">{b.stock}</td>
                        <td className="px-4 py-3">{formatDate(b.manufacturingDate)}</td>
                        <td className={`px-4 py-3 ${b.expiryDate && new Date(b.expiryDate) < new Date() ? 'text-red-600 font-medium' : ''}`}>
                          {formatDate(b.expiryDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {product.serials?.length > 0 && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Serials</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-gray-600">
                  <thead className="bg-gray-50 text-gray-900 font-medium">
                    <tr>
                      <th className="px-4 py-3 rounded-l-xl">Serial No.</th>
                      <th className="px-4 py-3 rounded-r-xl">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {product.serials.map((s: any) => (
                      <tr key={s.id} className="hover:bg-gray-50/50">
                        <td className="px-4 py-3 font-mono text-gray-900">{s.serialNumber}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                            s.status === 'AVAILABLE' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                          }`}>
                            {s.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {product.barcode && (
            <ProductBarcode barcode={product.barcode} name={product.name} />
          )}
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Tag className="w-5 h-5 text-primary-600" />
              Details
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-500">Category</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5">
                  {product.category ? (
                    <span className="inline-flex items-center rounded-full bg-primary-50 px-2.5 py-1 text-xs font-medium text-primary-700">
                      {product.category}
                    </span>
                  ) : 'Uncategorized'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Barcode</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5 font-mono">
                  {product.barcode ? (
                    <span className="inline-flex items-center gap-1">
                      <Barcode className="w-3.5 h-3.5 text-gray-400" />
                      {product.barcode}
                    </span>
                  ) : 'No barcode'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Batch Number</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5">{product.batchNumber || 'N/A'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Unit</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5">{product.unit || 'PIECE'}</dd>
              </div>
            </dl>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary-600" />
              Dates
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-xs text-gray-500">Manufacturing Date</dt>
                <dd className="text-sm font-medium text-gray-900 mt-0.5">{formatDate(product.manufacturingDate)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Expiry Date</dt>
                <dd className={`text-sm font-medium mt-0.5 ${product.expiryDate && new Date(product.expiryDate) < new Date() ? 'text-red-600' : 'text-gray-900'}`}>
                  {formatDate(product.expiryDate)}
                  {product.expiryDate && new Date(product.expiryDate) < new Date() && <span className="ml-1 text-xs text-red-600">(Expired)</span>}
                </dd>
              </div>
              <div className="pt-2 border-t border-gray-100">
                <dt className="text-xs text-gray-500">Created</dt>
                <dd className="text-sm text-gray-600 mt-0.5">{formatDate(product.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-500">Last Updated</dt>
                <dd className="text-sm text-gray-600 mt-0.5">{formatDate(product.updatedAt)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
