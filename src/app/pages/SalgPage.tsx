import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useModalParams } from '../hooks/useModalParams';
import svgPaths from '../imports/svg-mrnj5uwtcu';
import { posToast } from '../utils/posToast';
import { useLanguage } from '../contexts/LanguageContext';
import { useSettings } from '../contexts/SettingsContext';
import { usePOS } from '../contexts/POSContext';
import { OrderGroup } from '../components/OrderGroup';
import { AggregatedHandOpenOrderGroup } from '../components/AggregatedHandOpenOrderGroup';
import { AggregatedOrderClosedGroup } from '../components/AggregatedOrderClosedGroup';
import { InvoiceOrderGroup } from '../components/InvoiceOrderGroup';
import { SwipeableOrderItem, OrderLineState as SwipeableOrderLineState } from '../components/SwipeableOrderItem';
import { baseState } from '../components/orderLineState';
import { SwipeableDefaultOrderItem } from '../components/SwipeableDefaultOrderItem';
import { ItemDetailsDrawer, type ItemDetailsDrawerItem } from '../components/ItemDetailsDrawer';
import { PriceCheckEmptyState } from '../components/PriceCheckEmptyState';
import { PaymentSummary } from '../components/PaymentSummary';
import { CustomerBadge } from '../components/CustomerBadge';
import { BasketShoppingIcon } from '../components/BasketShoppingIcon';
import { CartSidebar, SelectCustomerButton, SidebarButton } from '../components/CartSidebar';
import { CartColumnHeader } from '../components/CartColumnHeader';
import { ChevronDown, Check, RotateCcw, ShoppingCart, Trash2, Plus, ClipboardList, User } from 'lucide-react';
import type { CartItem, OrderGroupData, ProductItem, RowState } from '../types/pos';
import { calcCustomerDiscount } from '../types/pos';
import { isFlowA, referenceOnlyPayment } from '../utils/settingsUrl';

/* ═══════════════════════════════════════════════════════════════════════════
   SVG helpers (Salg-specific icons)
   ═══════════════════════════════════════════════════════════════════════════ */

function SearchIcon() {
  return (
    <div className="absolute bottom-[2.05%] left-0 right-0 top-0">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 14 14">
        <g id="Group 3">
          <path clipRule="evenodd" d={svgPaths.p2d8c2380} fill="var(--fill-0, #090914)" fillRule="evenodd" id="Vector (Stroke)" />
          <path clipRule="evenodd" d={svgPaths.p3d995300} fill="var(--fill-0, #090914)" fillRule="evenodd" id="Vector (Stroke)_2" />
        </g>
      </svg>
    </div>
  );
}

function OrdersIcon() {
  return (
    <div className="flex items-center justify-center" data-name="Orders Icon">
      <ClipboardList size={15} className="text-foreground" />
    </div>
  );
}

function MobileShoppingCartIcon() {
  return (
    <div className="relative shrink-0 size-[16px]" data-name="Mobile Shopping Cart">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 16 16">
        <g id="Mobile Shopping Cart">
          <path d={svgPaths.p2468040} stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3125" />
          <path d="M2.25 12H10.25" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3125" />
          <path d={svgPaths.p2d8aab80} stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3125" />
          <path d={svgPaths.p34582180} stroke="var(--stroke-0, #42424A)" strokeWidth="1.3125" />
          <path d={svgPaths.pbb7e500} stroke="var(--stroke-0, #42424A)" strokeWidth="1.3125" />
          <g id="Group">
            <path d={svgPaths.p3fd93080} stroke="var(--stroke-0, #42424A)" strokeWidth="1.3125" />
            <path d={svgPaths.p27c8ec00} stroke="var(--stroke-0, #42424A)" strokeWidth="1.3125" />
          </g>
        </g>
      </svg>
    </div>
  );
}

function BarcodeScanGraphic() {
  return (
    <div className="absolute h-[92px] left-[15px] top-[11px] w-[84px]" data-name="graphic">
      <svg className="block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 84 92">
        <g id="graphic">
          <path d="M21 32.875V64.375" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M31.5 32.875V48.625" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M63 32.875V64.375" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M52.5 32.875V48.625" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M42 32.875V48.625" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M31.5 59.125H52.5" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M5.25 17.125V6.625H15.75" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M78.75 17.125V6.625H68.25" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M5.25 74.875V85.375H15.75" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
          <path d="M78.75 74.875V85.375H68.25" stroke="var(--stroke-0, #42424A)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5.23926" />
        </g>
      </svg>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Product Search Results (inline search table)
   ═══════════════════════════════════════════════════════════════════════════ */

function ProductSearchResults({
  searchQuery,
  onAddToSale,
}: {
  searchQuery: string;
  onAddToSale?: (item: ProductItem) => void;
}) {
  const { t } = useLanguage();
  const [loadedDetails, setLoadedDetails] = useState(
    new Set([469650132, 521954131, 516804172, 565151585, 565151588, 56082645]),
  );
  const [loadedStockAmounts, setLoadedStockAmounts] = useState<Record<number, string>>({});
  const [loadedInfoTags, setLoadedInfoTags] = useState<Record<number, string[]>>({});

  const [items, setItems] = useState<ProductItem[]>([
    { id: 469650132, varenr: '469650132', varetekst: 'ADAPTER GDE 16 PLUS FOR BORHAMMER', leverandor: 'BOSCH ROBERT AS', pris: '29,50 kr / STK', beholdning: '99 STK', info: [], isNonStock: false, state: 'normal' },
    { id: 521954131, varenr: '521954131', varetekst: 'BORHAMMER GBH 18V-20 SOLO L-BOXX', leverandor: 'Eikås Sagbruk AS', pris: '22,75 kr / STK', beholdning: '67 STK', info: [], isNonStock: false, state: 'normal' },
    { id: 516804172, varenr: '516804172', varetekst: 'BORHAMMER GBH 18V-26 SOLO L-BOXX...', leverandor: 'BOSCH ROBERT AS', pris: '31,00 kr / STK', beholdning: '48 STK', info: [], isNonStock: false, state: 'normal' },
    { id: 565151585, varenr: '565151585', varetekst: 'BORHAMMER GBH 18V-34 CF SOLO BITU...', leverandor: 'Eikås Sagbruk AS', pris: '24,90 kr / STK', beholdning: 'Not in stock', info: [], isNonStock: true, state: 'normal' },
    { id: 565151588, varenr: '565151588', varetekst: 'BORHAMMER GBH 18V-36 C SOLO CASE...', leverandor: 'Eikås Sagbruk AS', pris: '27,30 kr / STK', beholdning: '78 STK', info: ['Expired 10.09.2023'], isNonStock: false, state: 'normal' },
    { id: 56082645, varenr: '56082645', varetekst: 'Avslutningslist alu sølv 2M alloc dim 200x...', leverandor: 'Alloc AS', pris: '25,60 kr / STK', beholdning: '76 STK', info: ['Non-stock', 'Expired 10.09.2023', 'Nordic Swan Ecolabel', 'PEFC certificate'], isNonStock: true, state: 'normal' },
    { id: 789012345, varenr: '789012345', varetekst: 'BORHAMMER GBH 24V-32 PROFESSIONAL', leverandor: 'BOSCH ROBERT AS', pris: '45,00 kr / STK', beholdning: null, info: [], isNonStock: false, state: 'normal' },
    { id: 890123456, varenr: '890123456', varetekst: 'DRILL BIT SET 15PC HSS-G', leverandor: 'Eikås Sagbruk AS', pris: '18,90 kr / STK', beholdning: null, info: [], isNonStock: true, state: 'normal' },
    { id: 901234567, varenr: '901234567', varetekst: 'IMPACT WRENCH 18V SOLO', leverandor: 'BOSCH ROBERT AS', pris: '52,50 kr / STK', beholdning: null, info: [], isNonStock: false, state: 'normal' },
    { id: 912345678, varenr: '912345678', varetekst: 'CIRCULAR SAW BLADE 190MM', leverandor: 'Alloc AS', pris: '35,20 kr / STK', beholdning: null, info: [], isNonStock: false, state: 'normal' },
    { id: 923456789, varenr: '923456789', varetekst: 'SANDING DISC 125MM P120', leverandor: 'Eikås Sagbruk AS', pris: '12,40 kr / STK', beholdning: null, info: [], isNonStock: true, state: 'normal' },
    { id: 934567890, varenr: '934567890', varetekst: 'MEASURING TAPE 5M PROFESSIONAL', leverandor: 'BOSCH ROBERT AS', pris: '28,75 kr / STK', beholdning: null, info: [], isNonStock: false, state: 'normal' },
  ]);

  const filteredItems = items.filter((item) => {
    return (
      searchQuery === '' ||
      item.varenr.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.varetekst.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.leverandor.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const loadDetails = (id: number) => {
    const randomStock = Math.floor(Math.random() * 141) + 10;
    const possibleTags = ['Non-stock', 'Nordic Swan Ecolabel', 'PEFC certificate', 'FSC Certified', 'EU Ecolabel', 'Expired 15.03.2024', 'Expired 22.11.2023'];
    const numTags = Math.floor(Math.random() * 5);
    const shuffled = [...possibleTags].sort(() => Math.random() - 0.5);
    setLoadedStockAmounts((prev) => ({ ...prev, [id]: `${randomStock} STK` }));
    setLoadedInfoTags((prev) => ({ ...prev, [id]: shuffled.slice(0, numTags) }));
    setLoadedDetails((prev) => new Set([...prev, id]));
  };

  const cycleRowState = (id: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const flow: Record<RowState, RowState> = { normal: 'return', return: 'returned', returned: 'delete', delete: 'deleted', deleted: 'normal' };
          return { ...item, state: flow[item.state] };
        }
        return item;
      }),
    );
  };

  const getRowStyle = (state: RowState) => {
    switch (state) {
      case 'return': return 'bg-orange-100 border-l-4 border-orange-500';
      case 'returned': return 'bg-green-100 border-l-4 border-green-500';
      case 'delete': return 'bg-red-100 border-l-4 border-red-500';
      case 'deleted': return 'bg-green-100 border-l-4 border-green-500';
      default: return 'hover:bg-gray-50';
    }
  };

  const getActionButton = (item: ProductItem) => {
    const base = 'px-4 py-2 rounded font-semibold flex items-center gap-2 transition-colors';
    const style: Record<string, string> = { fontSize: 'var(--text-sm)' } as any;
    switch (item.state) {
      case 'return': return <button onClick={() => cycleRowState(item.id)} className={`${base} bg-orange-500 text-white hover:bg-orange-600`} style={style}><Check className="w-4 h-4" />{t('return')}</button>;
      case 'returned': return <button onClick={() => cycleRowState(item.id)} className={`${base} bg-green-500 text-white hover:bg-green-600`} style={style}><RotateCcw className="w-4 h-4" />{t('undoReturn')}</button>;
      case 'delete': return <button onClick={() => cycleRowState(item.id)} className={`${base} bg-red-500 text-white hover:bg-red-600`} style={style}><Trash2 className="w-4 h-4" />{t('delete')}</button>;
      case 'deleted': return <button onClick={() => cycleRowState(item.id)} className={`${base} bg-green-500 text-white hover:bg-green-600`} style={style}><RotateCcw className="w-4 h-4" />{t('undoDelete')}</button>;
      default: return <button onClick={() => cycleRowState(item.id)} className={`${base} bg-secondary text-secondary-foreground hover:bg-secondary/80`} style={style}>{t('actions')}</button>;
    }
  };

  return (
    <div className="flex-1 bg-card overflow-auto">
      <table className="w-full">
        <thead className="bg-secondary/50 sticky top-0 z-10">
          <tr className="text-left uppercase tracking-wide" style={{ fontSize: 'var(--text-xs)', fontWeight: 'var(--font-weight-medium)', color: 'var(--muted-foreground)' }}>
            <th className="px-6 py-3">{t('itemNumber')}</th>
            <th className="px-6 py-3">{t('itemText')}</th>
            <th className="px-6 py-3">{t('supplier')}</th>
            <th className="px-6 py-3">{t('price')}</th>
            <th className="px-6 py-3">{t('stock')}</th>
            <th className="px-6 py-3">{t('info')}</th>
            <th className="px-6 py-3">{t('action')}</th>
            <th className="px-6 py-3 w-12"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border bg-card">
          {filteredItems.length === 0 ? (
            <tr>
              <td colSpan={8} className="px-6 py-12 text-center text-muted-foreground" style={{ fontSize: 'var(--text-sm)' }}>{t('noItemsFound')}</td>
            </tr>
          ) : (
            filteredItems.map((item) => {
              const isLoaded = loadedDetails.has(item.id);
              return (
                <tr key={item.id} className={`transition-colors ${getRowStyle(item.state)}`}>
                  <td className="px-6 py-4 text-foreground" style={{ fontSize: 'var(--text-sm)' }}>{item.varenr}</td>
                  <td className="px-6 py-4 text-foreground" style={{ fontSize: 'var(--text-sm)' }}>{item.varetekst}</td>
                  <td className="px-6 py-4 text-muted-foreground" style={{ fontSize: 'var(--text-sm)' }}>{item.leverandor}</td>
                  <td className="px-6 py-4 text-foreground" style={{ fontSize: 'var(--text-sm)' }}>{item.pris}</td>
                  <td className="px-6 py-4">
                    {isLoaded ? (() => {
                      const display = loadedStockAmounts[item.id] || item.beholdning;
                      return display === 'Not in stock' ? (
                        <span className="bg-orange-50 text-orange-700 px-2 py-1 rounded" style={{ fontSize: 'var(--text-xs)' }}>{t('notInStock')}</span>
                      ) : (
                        <span className="text-green-600 font-medium flex items-center gap-1.5" style={{ fontSize: 'var(--text-sm)' }}>
                          <span className="w-2 h-2 bg-green-500 rounded-full"></span>{display}
                        </span>
                      );
                    })() : (
                      <button onClick={() => loadDetails(item.id)} className="px-3 py-1 font-medium text-primary bg-card border border-primary/30 rounded hover:bg-primary/5 transition-colors" style={{ fontSize: 'var(--text-xs)' }}>{t('load')}</button>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {isLoaded && (() => {
                      const info = loadedInfoTags[item.id] || item.info;
                      return info.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {info.map((tag, idx) => (
                            <span key={idx} className={`px-2 py-0.5 rounded ${tag.includes('Expired') ? 'bg-orange-50 text-orange-700' : tag === 'Non-stock' ? 'bg-secondary text-secondary-foreground' : 'bg-green-50 text-green-700'}`} style={{ fontSize: 'var(--text-xs)' }}>{tag}</span>
                          ))}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="px-6 py-4">{getActionButton(item)}</td>
                  <td className="px-6 py-4">
                    <button onClick={() => onAddToSale?.(item)} className="bg-primary text-primary-foreground p-2 rounded hover:bg-primary/90 transition-colors" title={t('addToOrderLine')}>
                      <Plus className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Order Items (cart line items area)
   ═══════════════════════════════════════════════════════════════════════════ */

function OrderItemsView({
  searchQuery,
  onAddToSale,
  orderGroups = [],
  swipeableOrderLineStates,
  onSwipeableStateChange,
  commitOnRelease,
  inlineQuantity,
  onRemoveOrderGroup,
  onRemoveAllItemsFromGroup,
  addedItems = [],
  onRemoveAddedItem,
  onUpdateAddedItem,
}: {
  searchQuery: string;
  onAddToSale: (item: CartItem) => void;
  orderGroups?: OrderGroupData[];
  swipeableOrderLineStates: Record<string, SwipeableOrderLineState>;
  onSwipeableStateChange: (groupId: string | number, itemIndex: number, newState: SwipeableOrderLineState) => void;
  commitOnRelease?: boolean;
  inlineQuantity?: boolean;
  onRemoveOrderGroup: (groupId: string) => void;
  onRemoveAllItemsFromGroup: (groupId: string) => void;
  addedItems?: CartItem[];
  onRemoveAddedItem: (index: number) => void;
  onUpdateAddedItem: (index: number, patch: Partial<CartItem>) => void;
}) {
  const { t } = useLanguage();
  const hasResults = searchQuery.length > 0;
  const [detailsItem, setDetailsItem] = React.useState<(ItemDetailsDrawerItem & { rowKey: string; onDelete: () => void }) | null>(null);

  const totalItemCount = React.useMemo(() => {
    let count = 0;
    orderGroups?.forEach((group) => {
      group.items.forEach((_, index) => {
        const key = `${group.id}-${index}`;
        if (baseState(swipeableOrderLineStates[key] || 'normal') !== 'deleted') count++;
      });
    });
    addedItems.forEach((_, index) => {
      const key = `added-${index}`;
      if (baseState(swipeableOrderLineStates[key] || 'normal') !== 'deleted') count++;
    });
    return count;
  }, [orderGroups, addedItems, swipeableOrderLineStates]);

  if (hasResults) {
    return (
      <div className="basis-0 content-stretch flex flex-col grow items-start min-h-px min-w-px relative shrink-0 w-full">
        <ProductSearchResults searchQuery={searchQuery} onAddToSale={onAddToSale as any} />
      </div>
    );
  }

  return (
    <div className="basis-0 content-stretch flex flex-col grow items-start min-h-px min-w-px relative shrink-0 w-full" data-name="Order items">
      <div className="content-stretch flex flex-col items-start relative size-full">
        {/* Column headers */}
        {(orderGroups.length > 0 || addedItems.length > 0) && (
          <CartColumnHeader
            trailing={totalItemCount > 0 && (
              <div className="font-normal" style={{ fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)' }}>{totalItemCount} {t('orderLines')}</div>
            )}
          />
        )}

        {/* Groups & items */}
        <div className="content-stretch flex flex-col gap-[10px] items-start relative shrink-0 w-full">
          {orderGroups.map((group) => {
            if (group.status === 'AggregatedHandOpen') {
              return (
                <AggregatedHandOpenOrderGroup
                  key={group.id}
                  orderNumber={group.orderNumber || ''}
                  source="Håndterminal"
                  dateTime={group.orderDate}
                  totalAmount={group.total}
                  prepaidAmount={group.prepaidAmount}
                  remainingAmount={group.remainingAmount}
                  badge={group.badge}
                  lines={group.items.map((item) => ({ id: item.id || `${group.id}-${item.sku}`, productName: item.name, productCode: item.sku, quantity: item.quantity, unit: item.unit, pricePerUnit: item.price, discount: item.discount || 0, total: item.total, originalTotal: item.originalTotal }))}
                  onRemoveAll={() => onRemoveAllItemsFromGroup(group.id)}
                />
              );
            }
            if (group.status === 'Invoice' && group.invoice) {
              return (
                <InvoiceOrderGroup
                  key={group.id}
                  invoice={group.invoice}
                  onRemove={() => onRemoveOrderGroup(group.id)}
                />
              );
            }
            if (group.status === 'AggregatedOrderClosed') {
              return (
                <AggregatedOrderClosedGroup
                  key={group.id}
                  orderNumber={group.orderNumber || ''}
                  orderDate={group.orderDate}
                  customerName={group.customerName || ''}
                  projectName={group.projectName}
                  totalAmount={group.total}
                  paymentStatus={group.paymentStatus}
                  paymentStatusVariant={group.paymentStatusVariant}
                  lines={group.items.map((item) => ({ id: item.id || `${group.id}-${item.sku}`, productName: item.name, productCode: item.sku, quantity: item.quantity, unit: item.unit, pricePerUnit: item.price, discount: item.discount || 0, total: item.total, originalTotal: item.originalTotal }))}
                  onRemoveAll={() => onRemoveAllItemsFromGroup(group.id)}
                />
              );
            }
            return (
              <OrderGroup
                key={group.id}
                orderNumber={group.orderNumber}
                orderDate={group.orderDate}
                customerName={group.customerName}
                projectName={group.projectName}
                phoneNumber={group.phoneNumber}
                total={group.total}
                itemCount={group.itemCount}
                label={group.label}
                showRemoveButton={group.showRemoveButton}
                onRemove={() => onRemoveOrderGroup(group.id)}
              >
                {group.items.map((item, index) => {
                  const key = `${group.id}-${index}`;
                  const swipeState = swipeableOrderLineStates[key] || 'normal';
                  return (
                    <SwipeableOrderItem
                      commitOnRelease={commitOnRelease}
                      key={index}
                      productName={item.name}
                      productCode={item.sku}
                      quantity={item.quantity}
                      unit={item.unit}
                      pricePerUnit={item.price}
                      discount={item.discount || 0}
                      total={item.total}
                      originalTotal={item.originalTotal}
                      label={item.label}
                      state={item.isDeleted && swipeState === 'normal' ? 'deleted' : swipeState}
                      locked={item.isDeleted}
                      onStateChange={(newState) => onSwipeableStateChange(group.id, index, newState)}
                      active={detailsItem?.rowKey === key}
                      onOpenDetails={() => setDetailsItem({
                        rowKey: key,
                        name: item.name,
                        sku: item.sku,
                        price: item.price,
                        discount: item.discount,
                        onDelete: () => onSwipeableStateChange(group.id, index, 'deleted'),
                      })}
                      onQuantityChange={() => {}}
                      onPriceChange={() => {}}
                      onDiscountChange={() => {}}
                    />
                  );
                })}
              </OrderGroup>
            );
          })}

          {addedItems.map((item, index) => {
            const key = `added-${index}`;
            const swipeState = swipeableOrderLineStates[key] || 'normal';
            // A deleted line stays on the list, struck through, so it can be swiped
            // a second time to undo. A credit-block "Remove items" deletes the same
            // way, so its lines show as deleted until a swipe state says otherwise.
            const contextDeleted = item.state === 'deleted';
            // Lines added as a return from Previous purchases rest as returned.
            const contextReturned = item.state === 'returned';
            const itemState = swipeState === 'normal' ? (contextDeleted ? 'deleted' : contextReturned ? 'returned' : swipeState) : swipeState;
            const itemTotal = item.total || item.price * item.quantity;
            const originalTotal = item.discount ? itemTotal / (1 - item.discount / 100) : itemTotal;
            return (
              <SwipeableDefaultOrderItem
                commitOnRelease={commitOnRelease}
                inlineQuantity={inlineQuantity}
                key={key}
                productName={item.name}
                productCode={item.sku}
                quantity={item.quantity}
                unit={item.unit}
                pricePerUnit={item.price}
                discount={item.discount || 0}
                total={itemTotal}
                originalTotal={originalTotal}
                label={item.label}
                state={itemState}
                active={detailsItem?.rowKey === key}
                onOpenDetails={() => setDetailsItem({
                  rowKey: key,
                  name: item.name,
                  sku: item.sku,
                  price: item.price,
                  discount: item.discount,
                  onDelete: () => {
                    onSwipeableStateChange('added', index, 'deleted');
                    onUpdateAddedItem(index, { state: 'deleted' });
                  },
                })}
                onStateChange={(newState) => {
                  onSwipeableStateChange('added', index, newState);
                  // Settling on deleted takes the line out of the sale total; settling
                  // back on normal after an undo puts it back in.
                  if (newState === 'deleted' && !contextDeleted) onUpdateAddedItem(index, { state: 'deleted' });
                  if (newState === 'normal' && contextDeleted) onUpdateAddedItem(index, { state: 'normal' });
                  if (contextReturned && baseState(newState) === 'normal') onUpdateAddedItem(index, { state: 'normal' });
                }}
                onQuantityChange={(newQuantity, newUnit) => {
                  onUpdateAddedItem(index, {
                    quantity: newQuantity,
                    unit: newUnit,
                    total: item.price * newQuantity * (1 - (item.discount || 0) / 100),
                  });
                }}
              />
            );
          })}
        </div>

        <ItemDetailsDrawer item={detailsItem} onClose={() => setDetailsItem(null)} onDelete={detailsItem?.onDelete} />

        {orderGroups.length === 0 && addedItems.length === 0 && (
          <div className="flex flex-col grow items-center justify-center gap-[12px] w-full text-center px-[24px]" data-name="Empty cart">
            <ShoppingCart size={56} strokeWidth={1.75} style={{ color: 'var(--muted-foreground)', opacity: 0.35 }} />
            <div className="flex flex-col items-center gap-[4px]">
              <p className="font-semibold" style={{ fontSize: 'var(--text-lg)', color: 'var(--muted-foreground)' }}>{t('emptyCartTitle')}</p>
              <p className="font-normal max-w-[280px]" style={{ fontSize: 'var(--text-sm)', color: 'var(--muted-foreground)' }}>{t('emptyCartBody')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Search & Actions bar
   ═══════════════════════════════════════════════���═══════════════════════════ */

function SearchAndActionsBar({
  orderGroups,
  swipeableOrderLineStates,
  onSwipeableStateChange,
  commitOnRelease,
  inlineQuantity,
  onRemoveOrderGroup,
  onRemoveAllItemsFromGroup,
  addedItems,
  onRemoveAddedItem,
  onUpdateAddedItem,
  erpScenario,
  selectedCustomer,
  hovedordrePlacement,
}: {
  orderGroups: OrderGroupData[];
  swipeableOrderLineStates: Record<string, SwipeableOrderLineState>;
  onSwipeableStateChange: (groupId: string | number, itemIndex: number, newState: SwipeableOrderLineState) => void;
  commitOnRelease?: boolean;
  inlineQuantity?: boolean;
  onRemoveOrderGroup: (groupId: string) => void;
  onRemoveAllItemsFromGroup: (groupId: string) => void;
  addedItems: CartItem[];
  onRemoveAddedItem: (index: number) => void;
  onUpdateAddedItem: (index: number, patch: Partial<CartItem>) => void;
  erpScenario?: string;
  selectedCustomer?: any;
  hovedordrePlacement?: 'A' | 'B' | 'C';
}) {
  const { t } = useLanguage();
  const { searchQuery, inventorySearchValue, setInventorySearchValue, setInventorySearchSubmitted, handleAddToSale, selectedHovedordre, parkedSales } = usePOS();
  const { parkingConcept } = useSettings();
  const { openModal, activeModal } = useModalParams();
  const [searchFocused, setSearchFocused] = React.useState(false);

  const isAspect4 = erpScenario === 'Aspect4' || erpScenario === 'Aspect4 DK';

  // Typing only edits the field; the product list opens on Enter.
  const handleSearchInput = (value: string) => {
    setInventorySearchValue(value);
  };
  const handleSearchSubmit = () => {
    const value = inventorySearchValue.trim();
    if (value.length === 0) return;
    setInventorySearchSubmitted(value);
    openModal('inventory');
  };

  return (
    <div className="basis-0 bg-card grow h-full min-h-px min-w-px relative shrink-0">
      <div className="size-full">
        <div className="box-border content-stretch flex flex-col gap-[20px] items-start justify-end p-[20px] relative size-full">
          <div className={`overflow-auto min-h-0 w-full${orderGroups.length === 0 && addedItems.length === 0 ? ' grow flex flex-col' : ''}`}>
            <OrderItemsView
              searchQuery={searchQuery}
              onAddToSale={handleAddToSale}
              orderGroups={orderGroups}
              swipeableOrderLineStates={swipeableOrderLineStates}
              onSwipeableStateChange={onSwipeableStateChange}
              commitOnRelease={commitOnRelease}
              inlineQuantity={inlineQuantity}
              onRemoveOrderGroup={onRemoveOrderGroup}
              onRemoveAllItemsFromGroup={onRemoveAllItemsFromGroup}
              addedItems={addedItems}
              onRemoveAddedItem={onRemoveAddedItem}
              onUpdateAddedItem={onUpdateAddedItem}
            />
          </div>
          <div className="content-stretch flex gap-[10px] items-center relative rounded-bl-[3px] rounded-br-[3px] shrink-0 w-full" data-name="Search and actions" data-inventory-anchor>
            <div className="basis-0 bg-card grow h-[48px] min-h-px min-w-px relative rounded-[var(--radius)] shrink-0" data-name="Textfield/Normal">
              <div
                aria-hidden="true"
                className="absolute border-solid inset-0 pointer-events-none rounded-[var(--radius)]"
                style={{ borderWidth: searchFocused ? '2px' : '1px', borderColor: searchFocused ? 'var(--ring)' : 'var(--border)' }}
              />
              <div className="flex flex-row items-center size-full">
                <div className="box-border content-stretch flex gap-[10px] h-[48px] items-center px-[14px] py-[8px] relative w-full">
                  <input
                    type="text"
                    value={inventorySearchValue}
                    onChange={(e) => handleSearchInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSearchSubmit(); }}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => setSearchFocused(false)}
                    placeholder={t('searchProducts')}
                    className="basis-0 font-normal grow leading-[1.75] min-h-px min-w-px relative shrink-0 text-foreground bg-transparent border-none outline-none placeholder:text-muted-foreground placeholder:opacity-60"
                    style={{ fontSize: 'var(--text-base)', fontFamily: "'Montserrat', sans-serif" }}
                  />
                  <div className="opacity-50 overflow-clip relative shrink-0 size-[14px]" data-name="Icon / Search">
                    <div className="absolute left-0 size-[57.6px] top-0" data-name="Icon Plate" />
                    <SearchIcon />
                  </div>
                </div>
              </div>
            </div>
            {/* Parking concept B: parked sales sit with the other "fetch" actions. */}
            {parkingConcept === 'B' && (
              <button
                onClick={() => openModal('parked')}
                disabled={parkedSales.length === 0}
                className={`box-border content-stretch flex gap-[8px] h-[48px] items-center justify-center px-[13px] py-[6px] relative rounded-[var(--radius)] shrink-0 transition-colors ${
                  parkedSales.length > 0
                    ? 'bg-card border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                    : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                }`}
              >
                <BasketShoppingIcon size={15} className={parkedSales.length > 0 ? 'text-foreground' : undefined} />
                <span
                  className={`font-semibold ${parkedSales.length > 0 ? 'text-foreground' : ''}`}
                  style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)' }}
                >
                  {t('parkedSales')}
                </span>
                {parkedSales.length > 0 && (
                  <div className="absolute bg-accent box-border content-stretch flex items-start right-0 top-0 translate-x-1/2 -translate-y-1/2 overflow-clip px-[7px] py-0 rounded-[100px]">
                    <div className="flex flex-col font-semibold justify-center leading-[0] relative shrink-0 text-center text-nowrap text-primary-foreground" style={{ fontSize: 'var(--text-sm)' }}>
                      <p className="leading-[1.75] whitespace-pre">{parkedSales.length}</p>
                    </div>
                  </div>
                )}
              </button>
            )}
            {/* Fetch order button */}
            <div className="content-stretch flex gap-[10px] items-start justify-center relative shrink-0">
              <div
                onClick={() => openModal('pickup')}
                className="bg-card box-border content-stretch flex gap-[8px] h-[48px] items-center justify-center px-[13px] py-[6px] relative rounded-[var(--radius)] shrink-0 cursor-pointer hover:bg-secondary/50 transition-colors"
              >
                <div aria-hidden="true" className="absolute border border-border border-solid inset-0 pointer-events-none rounded-[var(--radius)]" />
                <div className="overflow-clip relative shrink-0 size-[15px]" data-name="Icon / Orders">
                  <div className="absolute left-0 size-[15px] top-0" />
                  <OrdersIcon />
                </div>
                <p className="font-semibold leading-[1.75] relative shrink-0 text-foreground text-nowrap whitespace-pre" style={{ fontSize: 'var(--text-lg)' }}>{t('fetchOrder')}</p>
              </div>
            </div>
            {/* PDA button */}
            <button
              onClick={() => openModal('pda')}
              className="bg-card border border-border box-border content-stretch cursor-pointer flex gap-[8px] h-[48px] items-center justify-center px-[13px] py-[6px] relative rounded-[var(--radius)] shrink-0 hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring transition-colors"
            >
              <MobileShoppingCartIcon />
              <span className="font-semibold text-foreground" style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)', lineHeight: 1.75 }}>{t('fetchFromHandTerminal')}</span>
              <div className="absolute bg-accent box-border content-stretch flex items-start right-0 top-0 translate-x-1/2 -translate-y-1/2 overflow-clip px-[7px] py-0 rounded-[100px]">
                <div className="flex flex-col font-semibold justify-center leading-[0] relative shrink-0 text-center text-nowrap text-primary-foreground" style={{ fontSize: 'var(--text-sm)' }}>
                  <p className="leading-[1.75] whitespace-pre">2</p>
                </div>
              </div>
            </button>
            {/* Hovedordre trigger, variant A: action bar only. Shown from the
                start; a main order needs a customer to give it context. */}
            {isAspect4 && hovedordrePlacement === 'A' && (
              <button
                onClick={() => openModal('hovedordre')}
                disabled={!selectedCustomer}
                className={`box-border content-stretch flex gap-[8px] h-[48px] items-center justify-center px-[13px] py-[6px] relative rounded-[var(--radius)] shrink-0 transition-colors ${
                  selectedCustomer
                    ? 'bg-card border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                    : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                }`}
              >
                <span
                  className={selectedCustomer ? 'text-foreground' : undefined}
                  style={{ fontFamily: "'Montserrat', sans-serif" }}
                >
                  {selectedHovedordre ? selectedHovedordre.ordrenummer : t('velgHovedordre')}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* Hovedordre trigger as it appears in the sidebar, under the customer card.
   Used by variants B and C; `disabled` covers B's pre-customer state. */
function SidebarHovedordreButton({ disabled = false }: { disabled?: boolean }) {
  const { t } = useLanguage();
  const { openModal } = useModalParams();
  const { selectedHovedordre } = usePOS();
  return (
    <button
      onClick={() => openModal('hovedordre')}
      disabled={disabled}
      className={`h-[48px] min-w-[100px] relative rounded-[var(--radius)] shrink-0 w-full transition-colors ${
        disabled
          ? 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
          : 'bg-card border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
      }`}
    >
      <div className="flex flex-row items-center justify-center min-w-inherit size-full">
        <div className="box-border content-stretch flex gap-[8px] h-[48px] items-center justify-center min-w-inherit px-[15px] py-[6px] relative w-full">
          <span
            className={disabled ? undefined : 'text-foreground'}
            style={{ fontFamily: "'Montserrat', sans-serif", fontWeight: 'var(--font-weight-semibold)' as React.CSSProperties['fontWeight'], fontSize: 'var(--text-lg)', lineHeight: 1.75 }}
          >
            {selectedHovedordre ? selectedHovedordre.ordrenummer : t('velgHovedordre')}
          </span>
        </div>
      </div>
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   Salg Page
   ═══════════════════════════════════════════════════════════════════════════ */

export default function SalgPage() {
  const navigate = useNavigate();
  const { openModal, activeModal } = useModalParams();
  const { t } = useLanguage();
  const { erpScenario, hovedordrePlacement, switchUserFlow, parkingConcept, paymentCase, salePayments, unfinishedPaymentVersion } = useSettings();
  const {
    selectedCustomer,
    customerReference,
    selectedProject,
    handleRemoveCustomer,
    orderGroups,
    handleRemoveOrderGroup,
    handleRemoveAllItemsFromGroup,
    addedItems,
    handleRemoveAddedItem,
    handleUpdateAddedItem,
    paymentTotals,
    hasOrderItems,
    vipCard,
    setVipCard,
    parkSale,
    parkedSales,
  } = usePOS();

  const [swipeableOrderLineStates, setSwipeableOrderLineStates] = useState<Record<string, SwipeableOrderLineState>>({});

  /* An emptied sale (e.g. completed as a packing slip) must not leave stale
     swipe states behind — the keys would be reused by the next sale's lines. */
  React.useEffect(() => {
    if (orderGroups.length === 0 && addedItems.length === 0) {
      setSwipeableOrderLineStates((prev) => (Object.keys(prev).length ? {} : prev));
    }
  }, [orderGroups.length, addedItems.length]);

  const handleSwipeableStateChange = (groupId: string | number, itemIndex: number, newState: SwipeableOrderLineState) => {
    setSwipeableOrderLineStates((prev) => ({ ...prev, [`${groupId}-${itemIndex}`]: newState }));
  };

  /* Recalculate payment totals accounting for swipeable states */
  const localPaymentTotals = React.useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    let itemCount = 0;
    let returnAmount = 0;

    orderGroups.forEach((group) => {
      const allDeleted = group.items.every((item, idx) => {
        const key = `${group.id}-${idx}`;
        return item.isDeleted || baseState(swipeableOrderLineStates[key] || 'normal') === 'deleted';
      });
      if (allDeleted && group.items.length > 0) return;

      group.items.forEach((item, idx) => {
        const key = `${group.id}-${idx}`;
        const state = baseState(swipeableOrderLineStates[key] || 'normal');
        if (item.isDeleted || state === 'deleted') return;
        const lineTotal = (item.price || 0) * (item.quantity || 0);

        if (state === 'returned') {
          returnAmount += lineTotal;
          itemCount += 1;
          if (item.discount) totalDiscount -= lineTotal * (item.discount / 100);
          return;
        }

        itemCount += 1;
        subtotal += lineTotal;
        if (item.discount) totalDiscount += lineTotal * (item.discount / 100);
      });
    });

    addedItems.forEach((item, index) => {
      const key = `added-${index}`;
      const state = baseState(swipeableOrderLineStates[key] || 'normal');
      if (state === 'deleted') return;
      const lineTotal = (item.price || 0) * (item.quantity || 0);

      if (state === 'returned') {
        returnAmount += lineTotal;
        itemCount += 1;
        if (item.discount) totalDiscount -= lineTotal * (item.discount / 100);
        return;
      }

      itemCount += 1;
      subtotal += lineTotal;
      if (item.discount) totalDiscount += lineTotal * (item.discount / 100);
    });

    const customerDiscountRate = selectedCustomer?.discountRate ?? 0;
    const customerDiscount = calcCustomerDiscount(subtotal - totalDiscount, customerDiscountRate);
    return { subtotal, discount: totalDiscount, customerDiscount, customerDiscountRate, total: subtotal - totalDiscount - customerDiscount - returnAmount, itemCount, returnAmount };
  }, [orderGroups, addedItems, swipeableOrderLineStates, selectedCustomer]);

  const localHasItems = localPaymentTotals.itemCount > 0;
  /* Prototype A + Nexstep: a filled customer reference stands in for a customer. */
  const hasReferenceOnly = referenceOnlyPayment(switchUserFlow, erpScenario) && customerReference.trim() !== '';
  const canPay = localHasItems && (!!selectedCustomer || hasReferenceOnly);
  /* A VIP-card sale settles as a packing slip — direct payment is not offered. */
  /* A Payment case (prototype scenario) skips the customer requirement: only items in the
     order are needed. A VIP card still blocks direct payment. */
  const canPayNow = (paymentCase !== 'Default' ? localHasItems : canPay) && !vipCard;
  /* Partial payment scope: the order window shows an Unfinished payment card (cash paid, card open).
     Amounts are derived from the order total for now, not from stored payments. */
  // Version 2: failed card line in red, cash line green without the check icon.
  const unfinishedV2 = unfinishedPaymentVersion === '2';
  const unfinishedV3 = unfinishedPaymentVersion === '3';
  const failedTextStyle = { color: (unfinishedV2 || unfinishedV3) ? 'var(--color-destructive)' : 'var(--foreground)' };
  const partialScope = paymentCase === 'Partial payment' && localHasItems;
  // Once payments exist on the sale (from the payment page), the panel shows those instead of the estimate.
  const livePayments = salePayments.filter(p => !p.reversed);
  const hasLivePayments = livePayments.length > 0;
  const paidSum = livePayments.filter(p => (p.status ?? 'success') === 'success').reduce((sum, p) => sum + p.amount, 0);
  // Whole kroner, same as the payment page, so the split adds up on screen.
  const partialTotal = Math.round(localPaymentTotals.total);
  const partialCash = Math.round(partialTotal * 0.6);
  const partialOpen = Math.max(0, partialTotal - partialCash);
  const partialRemaining = hasLivePayments ? Math.max(0, partialTotal - paidSum) : partialOpen;
  // Paid rows sit above Discount; "To pay" = total (already net of discount) minus what is paid.
  const paidSuccess = livePayments.filter(p => (p.status ?? 'success') === 'success');
  const paidRowsData = partialScope
    ? (hasLivePayments ? paidSuccess.map(p => ({ id: p.id, label: p.methodLabel, amount: p.amount })) : [{ id: 'estimate-cash', label: t('cash'), amount: partialCash }])
    : [];
  // Versions 2 and 3: no box; the failed card attempt becomes a red row in the summary.
  const failedRowsData = partialScope && (unfinishedV2 || unfinishedV3)
    ? (hasLivePayments
        ? livePayments.filter(p => (p.status ?? 'success') !== 'success').map(p => ({ id: p.id, amount: p.amount }))
        : [{ id: 'estimate-card-failed', amount: partialOpen }])
    : [];
  const paidForToPay = paidRowsData.reduce((sum, r) => sum + r.amount, 0);
  const summaryTotal = partialScope ? Math.max(0, partialTotal - paidForToPay) : localPaymentTotals.total;
  // Payments in place: a sticky orange toast the cashier must close.
  const lockToastShown = useRef(false);
  useEffect(() => {
    // Only on the order window: while the payment page is open it has its own toasts.
    if (partialScope && (hasLivePayments || unfinishedV3) && activeModal !== 'payment') {
      if (!lockToastShown.current) {
        lockToastShown.current = true;
        if (unfinishedV3) {
          // Version 3: the notice is the toast, with what is paid and what remains.
          const amt = (n: number) => `${n.toLocaleString('no-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
          posToast.warningTitled(
            t('paymentNotFinished'),
            t('paidRemainingText').replace('{paid}', amt(paidForToPay)).replace('{remaining}', amt(summaryTotal)),
          );
        } else {
          posToast.warning(t('lockedWhileUnfinished'), Infinity);
        }
      }
    } else {
      lockToastShown.current = false;
    }
  }, [partialScope, hasLivePayments, unfinishedV3, activeModal, t]);
  const fmtAmount = (n: number) => `${n.toLocaleString('no-NO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  /* Over the card's credit limit is treated as a blocked card for status
     display (badge/banner), same as a true Aspect4-blocked card. */
  const vipOverLimit = !!vipCard && localPaymentTotals.total > vipCard.creditLimit;

  return (
    <div className="content-stretch flex flex-row flex-1 items-stretch relative shrink-0 w-full z-[1] min-h-0" data-name="Body">
      {/* Main cart area */}
      <SearchAndActionsBar
        orderGroups={orderGroups}
        swipeableOrderLineStates={swipeableOrderLineStates}
        onSwipeableStateChange={handleSwipeableStateChange}
        // Prototype A keeps the two-step swipe (arm, then tap the panel); B and C act on release.
        commitOnRelease={!isFlowA(switchUserFlow)}
        // Prototype C edits the quantity inline between the steppers.
        inlineQuantity={switchUserFlow === 'C'}
        onRemoveOrderGroup={handleRemoveOrderGroup}
        onRemoveAllItemsFromGroup={handleRemoveAllItemsFromGroup}
        addedItems={addedItems}
        onRemoveAddedItem={handleRemoveAddedItem}
        onUpdateAddedItem={handleUpdateAddedItem}
        erpScenario={erpScenario}
        selectedCustomer={selectedCustomer}
        hovedordrePlacement={hovedordrePlacement}
      />

      {/* Sidebar */}
      <CartSidebar>
        {/* Parking concepts B and C: Park sits top-aligned; the rest of the sidebar
            stays bottom-aligned, so a spacer takes the slack in between.
            C adds the Parked sales button directly below Park. */}
        {parkingConcept === 'D' && (
          <>
            {/* Concept D: one split button. Left parks the sale, right is a cart
                dropdown button (count + chevron) that opens the parked sales. */}
            <div className="flex w-full shrink-0 gap-[2px]" data-name="Park split button" data-park-anchor>
              <button
                disabled={!hasOrderItems}
                onClick={() => { parkSale(); posToast.success(t('saleParkedToast')); }}
                className={`h-[48px] grow rounded-l-[var(--radius)] font-semibold transition-colors ${
                  hasOrderItems
                    ? 'bg-card text-foreground border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                    : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                }`}
                style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)' }}
              >
                {t('parkSale')}
              </button>
              <button
                disabled={parkedSales.length === 0}
                onClick={() => openModal('parked')}
                aria-label={t('parkedSales')}
                aria-haspopup="dialog"
                className={`relative h-[48px] shrink-0 px-[14px] rounded-r-[var(--radius)] font-semibold transition-colors flex items-center gap-[8px] ${
                  parkedSales.length > 0
                    ? 'bg-card text-foreground border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                    : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                }`}
                style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)' }}
              >
                <BasketShoppingIcon size={18} />
                {parkedSales.length > 0 && <span>{parkedSales.length}</span>}
                <ChevronDown size={16} />
              </button>
            </div>
            <div className="grow w-full" aria-hidden="true" />
          </>
        )}
        {(parkingConcept === 'B' || parkingConcept === 'C') && (
          <>
            <div className="flex flex-col gap-[10px] w-full shrink-0">
              <button
                disabled={!hasOrderItems}
                onClick={() => { parkSale(); posToast.success(t('saleParkedToast')); }}
                className={`h-[48px] w-full shrink-0 rounded-[var(--radius)] font-semibold transition-colors ${
                  hasOrderItems
                    ? 'bg-card text-foreground border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                    : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                }`}
                style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)' }}
              >
                {t('parkSale')}
              </button>
              {parkingConcept === 'C' && (
                <button
                  disabled={parkedSales.length === 0}
                  onClick={() => openModal('parked')}
                  className={`relative h-[48px] w-full shrink-0 rounded-[var(--radius)] font-semibold transition-colors flex items-center justify-center gap-[8px] ${
                    parkedSales.length > 0
                      ? 'bg-card text-foreground border border-border cursor-pointer hover:border-primary hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring'
                      : 'bg-secondary text-secondary-foreground opacity-60 cursor-not-allowed'
                  }`}
                  style={{ fontFamily: "'Montserrat', sans-serif", fontSize: 'var(--text-lg)' }}
                >
                  <BasketShoppingIcon size={18} />
                  {t('parkedSales')}
                  {parkedSales.length > 0 && (
                    <span
                      className="absolute right-0 top-0 translate-x-1/2 -translate-y-1/2 bg-accent text-primary-foreground rounded-[100px] px-[7px] font-semibold leading-[1.75]"
                      style={{ fontSize: 'var(--text-sm)' }}
                    >
                      {parkedSales.length}
                    </span>
                  )}
                </button>
              )}
            </div>
            <div className="grow w-full" aria-hidden="true" />
          </>
        )}
        {!selectedCustomer ? (
          <div className="content-stretch flex flex-col gap-[20px] items-start relative shrink-0 w-full" data-name="Customer select">
            <SelectCustomerButton onClick={() => openModal('customer')} />
            {(erpScenario === 'Aspect4' || erpScenario === 'Aspect4 DK') && hovedordrePlacement === 'B' && (
              <SidebarHovedordreButton disabled />
            )}
          </div>
        ) : (
          <div className="content-stretch flex flex-col gap-[10px] items-start relative shrink-0 w-full">
            <CustomerBadge
              customer={selectedCustomer}
              project={selectedProject}
              mode="sales"
              onEdit={() => openModal('customer')}
              onRemove={() => {
                const hasFetchedOrder = orderGroups.some(
                  (g) => g.type === 'order' && g.items.some((i) => !i.isDeleted),
                );
                if (hasFetchedOrder) {
                  posToast.error(t('cannotChangeCustomerFetchedOrder'), 4000);
                  return;
                }
                handleRemoveCustomer();
              }}
              onGiftCard={() => {}}
              onBankTerminal={() => {}}
              onExchangeSlip={() => openModal('faktura')}
              onPreviousPurchases={() => navigate('/tidligere-kjop')}
              onCreateAccountPayment={switchUserFlow === 'C' ? () => openModal('account-payment') : undefined}
              vipCard={vipCard}
              onRemoveVipCard={() => { setVipCard(null); posToast.success(t('vipCardRemovedToast')); }}
              vipOverLimit={vipOverLimit}
            />
            {(erpScenario === 'Aspect4' || erpScenario === 'Aspect4 DK') &&
              (hovedordrePlacement === 'B' || hovedordrePlacement === 'C') && (
              <SidebarHovedordreButton />
            )}
          </div>
        )}

        {/* Unfinished payment: warning style from the design system (orange border, orange title, no close). */}
        {partialScope && !unfinishedV2 && !unfinishedV3 && (
          <div
            className="w-full flex flex-col gap-[8px] rounded-[var(--radius)] p-[15px] shrink-0"
            data-name="Unfinished payment"
            style={{ background: 'var(--Orange-Orange-98, #FFF8F3)', border: '1px solid var(--Orange-Orange-60, #E66F04)', fontSize: '16px' }}
          >
            <p className="font-semibold" style={{ color: 'var(--Orange-Orange-60, #E66F04)' }}>{t('unfinishedPayment')}</p>
            {hasLivePayments ? livePayments.filter(p => (p.status ?? 'success') !== 'success').map(pay => (
              <div key={pay.id} className="flex justify-between gap-[12px]">
                <span style={failedTextStyle}>{t('cardPaymentFailed')}</span>
                <span className="whitespace-nowrap" style={failedTextStyle}>{fmtAmount(pay.amount)}</span>
              </div>
            )) : (
              <div className="flex justify-between gap-[12px]">
                <span style={failedTextStyle}>{t('cardPaymentFailed')}</span>
                <span className="whitespace-nowrap" style={failedTextStyle}>{fmtAmount(partialOpen)}</span>
              </div>
            )}
          </div>
        )}

        {/* Always shown, so the cashier sees how the sale will be calculated
            before the first line is added — it simply reads 0,00 until then. */}
        <PaymentSummary
          subtotal={localPaymentTotals.subtotal}
          discount={localPaymentTotals.discount + (localPaymentTotals.customerDiscount ?? 0)}
          total={summaryTotal}
          itemCount={localPaymentTotals.itemCount}
          returnAmount={localPaymentTotals.returnAmount || 0}
          paidAbove={unfinishedV3 && paidForToPay > 0 ? (
            <div className="content-stretch flex items-center justify-between relative shrink-0 w-full">
              <p className="font-normal leading-[1.75] relative shrink-0 text-[#090914] text-[14px]">{t('paid')}</p>
              <p className="font-normal leading-[1.75] relative shrink-0 text-[#090914] text-[14px] whitespace-nowrap">{fmtAmount(paidForToPay)}</p>
            </div>
          ) : undefined}
          paidRows={((!unfinishedV3 && paidRowsData.length > 0) || failedRowsData.length > 0) ? <>{(unfinishedV3 ? [] : paidRowsData).map(r => (
            <div key={r.id} className="content-stretch flex items-center justify-between relative shrink-0 w-full">
              <p className="font-normal leading-[1.75] relative shrink-0 text-[#090914] text-[14px]" style={unfinishedV2 ? { color: 'var(--color-success, #3d9a50)' } : undefined}>{r.label}</p>
              <p className="font-normal leading-[1.75] relative shrink-0 text-[#090914] text-[14px] whitespace-nowrap" style={unfinishedV2 ? { color: 'var(--color-success, #3d9a50)' } : undefined}>
                {fmtAmount(r.amount)}{!unfinishedV2 && <> <span style={{ color: 'var(--color-success, #3d9a50)' }}>✓</span></>}
              </p>
            </div>
          ))}{failedRowsData.map(r => (
            <div key={r.id} className="content-stretch flex items-center justify-between relative shrink-0 w-full">
              <p className="font-normal leading-[1.75] relative shrink-0 text-[14px]" style={failedTextStyle}>{t('cardPaymentFailed')}</p>
              <p className="font-normal leading-[1.75] relative shrink-0 text-[14px] whitespace-nowrap" style={failedTextStyle}>{fmtAmount(r.amount)}</p>
            </div>
          ))}</> : undefined}
        />

        <div className="content-stretch flex flex-col gap-[10px] items-start justify-end relative shrink-0 w-full" data-name="Buttons">
          {/* Always present, so the path to a packing slip stays visible — it
              only becomes actionable once there is a customer and a line. */}
          {/* Always present, so the path to a packing slip stays visible — it
              only becomes actionable once there is a customer and a line. */}
          <SidebarButton variant="outline" disabled={!canPay || partialScope} onClick={() => { if (canPay && !partialScope) openModal('packing-slip-signature'); }}>
            {t('createPackingSlip')}
          </SidebarButton>
          <SidebarButton
            variant="primary"
            disabled={partialScope ? !localHasItems : !canPayNow}
            title={vipCard ? t('vipDeliveryNoteOnly') : undefined}
            onClick={() => { if (partialScope ? localHasItems : canPayNow) openModal('payment'); }}
          >
            {t('payNow')}
          </SidebarButton>
        </div>
      </CartSidebar>
    </div>
  );
}