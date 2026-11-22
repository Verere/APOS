"use client"
import { useContext, useEffect, useState, useRef, useActionState, useMemo, useCallback } from 'react';
import { ScrollArea, Box, Heading } from '@radix-ui/themes';
import { toast } from 'react-toastify';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useDebouncedCallback } from 'use-debounce';
import moment from 'moment';
import { MdSearch } from 'react-icons/md';
import { currencyFormat } from '@/utils/currency';
import { CartContext } from '@/context/CartContext';
import { GlobalContext } from '@/context';
import { Cart } from '../CartItem/Cart';
import { CartTotal } from '../CartItem/CartTotal';
import CommonListing from '../CommonListing';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import PrintPage from '../Print';
import TopBar from '../topbar/topbar';
import { addOrder } from '@/actions';
import InvoiceModal from './InvoiceModal';
import PosPaymentModal from './PosPaymentModal';
import CreditPaymentModal from './CreditPaymentModal';
import BarcodeScanner from './BarcodeScanner';
import { resolveSellingPriceDetails } from '@/lib/pricingService';
import { Receipt, Wallet } from 'lucide-react';
import { getLatestSyncFailureInfo, getSyncQueueSummary, syncPendingTransactions } from '@/lib/pos/syncEngine';
import { getLocalCatalogLastSyncedAt, getLocalCustomersBySlug, getLocalProductsBySlug, hydrateLocalCatalog, shouldUseLocalCatalog } from '@/lib/pos/localCatalogService';

const PosPage = ({
  slug,
  menus,
  orderRcpt,
  sales,
  getHotel,
  pays,
  customers,
  serverUnavailable = false,
  serverErrorMessage = '',
  pricingSettings = {},
  printingSettings = {},
  allowCreditSales = true,
  allowPriceAdjustment = false,
  allowPriceTypeSelection = false,
  allowDecimalQuantity = false,
  enableBusinessDate = false,
  deliveryEnabled = false,
  serviceChargeEnabled = false,
  discountEnabled = false,
  otherPaymentMethods = [],
  bankNames = [],
  referrerBonusPercentage = 0,
  printInvoiceEnabled = false,
  allowComplimentarySale = false
}) => {
  const { location, setBusDate, setHotel, setStore, payment, cartValue, user } = useContext(GlobalContext);
  const { cart, order, setCart, setCPayment, setSelectedCustomer, setCreditSale } = useContext(CartContext);
  const [showScanner, setShowScanner] = useState(false);
  const [scannerLoading, setScannerLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [item, setItem] = useState('');
  const [showCart, setShowCart] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invoiceData, setInvoiceData] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentMode, setPaymentMode] = useState('payment');
  const [showCreditPaymentModal, setShowCreditPaymentModal] = useState(false);
  const [selectedPriceTypeId, setSelectedPriceTypeId] = useState('');
  const [onlineStatus, setOnlineStatus] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [syncQueueSummary, setSyncQueueSummary] = useState({ total: 0, pending: 0, syncing: 0, failed: 0, synced: 0 });
  const [syncFailureInfo, setSyncFailureInfo] = useState(null);
  const [isSyncingQueue, setIsSyncingQueue] = useState(false);
  const [localMenus, setLocalMenus] = useState([]);
  const [localCustomers, setLocalCustomers] = useState([]);
  const [localCatalogLastSyncedAt, setLocalCatalogLastSyncedAt] = useState('');
  const [enableBusinessDateState, setEnableBusinessDateState] = useState(Boolean(enableBusinessDate));
  const [businessDateInput, setBusinessDateInput] = useState(() => moment().format('YYYY-MM-DD'));
  const [businessDateReason, setBusinessDateReason] = useState('');
  const [printingSettingsState, setPrintingSettingsState] = useState({
    receiptFontFamily: printingSettings?.receiptFontFamily || 'monospace',
    receiptFontSize: Number(printingSettings?.receiptFontSize) || 12,
    receiptFooterNote: printingSettings?.receiptFooterNote || printingSettings?.receiptSpecialNote || '',
  });

  const receiptFontFamily = printingSettingsState.receiptFontFamily || 'monospace';
  const receiptFontSize = Number(printingSettingsState.receiptFontSize) || 12;
  const receiptFooterNote = printingSettingsState.receiptFooterNote || '';
  const receiptSpecialNote = receiptFooterNote;

  const bDate = useMemo(() => {
    const parsed = moment(businessDateInput, 'YYYY-MM-DD', true)
    return parsed.isValid() ? parsed.format('D/MM/YYYY') : moment().format('D/MM/YYYY')
  }, [businessDateInput]);
  const isBackdatedBusinessDate = useMemo(() => {
    const parsed = moment(businessDateInput, 'YYYY-MM-DD', true)
    if (!parsed.isValid()) return false
    return moment().startOf('day').diff(parsed.startOf('day'), 'days') === 1
  }, [businessDateInput]);
  const searchParams = useSearchParams();
  const { replace } = useRouter();
  const [state] = useActionState(addOrder, {});
  const pathname = usePathname();
  const inputRef = useRef(null);

  const effectiveMenus = useMemo(() => {
    if (Array.isArray(menus) && menus.length > 0) return menus;
    return localMenus;
  }, [menus, localMenus]);

  const effectiveCustomers = useMemo(() => {
    if (Array.isArray(customers) && customers.length > 0) return customers;
    return localCustomers;
  }, [customers, localCustomers]);

  const localCatalogLastSyncedLabel = useMemo(() => {
    if (!localCatalogLastSyncedAt) return 'Unknown'

    const date = new Date(localCatalogLastSyncedAt)
    if (Number.isNaN(date.getTime())) return 'Unknown'

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date)
  }, [localCatalogLastSyncedAt]);

  const localCatalogFreshness = useMemo(() => {
    if (!localCatalogLastSyncedAt) {
      return {
        status: 'Unknown',
        classes: 'bg-red-100 text-red-700',
      }
    }
    const lastSyncedAt = new Date(localCatalogLastSyncedAt).getTime()
    if (!Number.isFinite(lastSyncedAt)) {
      return {
        status: 'Unknown',
        classes: 'bg-red-100 text-red-700',
      }
    }

    const ageMinutes = (Date.now() - lastSyncedAt) / 60000

    if (ageMinutes <= 30) {
      return {
        status: 'Fresh',
        classes: 'bg-emerald-100 text-emerald-700',
      }
    }

    if (ageMinutes <= 240) {
      return {
        status: 'Stale',
        classes: 'bg-amber-100 text-amber-700',
      }
    }

    return {
      status: 'Old',
      classes: 'bg-red-100 text-red-700',
    }
  }, [localCatalogLastSyncedAt]);

  const syncRetryLabel = useMemo(() => {
    const retryAt = syncFailureInfo?.nextRetryAt ? new Date(syncFailureInfo.nextRetryAt) : null;
    if (!retryAt || Number.isNaN(retryAt.getTime())) return 'soon';

    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(retryAt);
  }, [syncFailureInfo]);

  const dbRetryIssue = useMemo(() => {
    const message = String(syncFailureInfo?.lastError || '').toLowerCase();
    const classification = String(syncFailureInfo?.classification || '').toUpperCase();

    if (!message && !classification) return false;

    return (
      classification === 'TRANSIENT' &&
      (
        message.includes('db_unavailable') ||
        message.includes('database is temporarily unavailable') ||
        message.includes('querysrv') ||
        message.includes('eservfail') ||
        message.includes('server selection timed out') ||
        message.includes('enotfound') ||
        message.includes('econnrefused')
      )
    );
  }, [syncFailureInfo]);

  const filteredProducts = useMemo(() => {
    if (!item) return effectiveMenus;
          const receiptSpecialNote = String(printingSettings?.receiptSpecialNote || '').trim();
    const searchTerm = item.toLowerCase();
    return effectiveMenus.filter((menu) =>
      menu.name.toLowerCase().includes(searchTerm) || menu.barcode === item
    );
  }, [item, effectiveMenus]);

  const selectedCustomerData = useMemo(() => {
    if (!selectedCustomerId) return null;
    return effectiveCustomers?.find(c => c._id === selectedCustomerId) || null;
  }, [selectedCustomerId, effectiveCustomers]);

  const selectedCustomerWalletBalance = useMemo(() => {
    return Number(selectedCustomerData?.walletBalance || 0)
  }, [selectedCustomerData])

  const availablePriceTypes = useMemo(() => {
    const all = Array.isArray(pricingSettings?.priceTypes) ? pricingSettings.priceTypes : [];
    return all.filter((pt) => pt?.active !== false && pt?.id && pt?.name);
  }, [pricingSettings]);

  const effectivePricingSettings = useMemo(() => ({
    ...pricingSettings,
    defaultPriceTypeId: selectedPriceTypeId || pricingSettings?.defaultPriceTypeId || null,
  }), [pricingSettings, selectedPriceTypeId]);

  const effectiveSelectedCustomer = useMemo(() => {
    if (!selectedCustomerData) {
      return selectedPriceTypeId ? { priceTypeId: selectedPriceTypeId } : null;
    }

    if (!selectedPriceTypeId) return selectedCustomerData;
    return { ...selectedCustomerData, priceTypeId: selectedPriceTypeId };
  }, [selectedCustomerData, selectedPriceTypeId]);

  useEffect(() => {
    setSelectedPriceTypeId('');
  }, [slug]);

  useEffect(() => {
    const syncCatalog = async () => {
      if (!slug || typeof window === 'undefined') return;

      if (!shouldUseLocalCatalog({ serverUnavailable, menus })) {
        await hydrateLocalCatalog({
          slug,
          products: menus,
          customers,
        });
        const syncedAt = await getLocalCatalogLastSyncedAt(slug)
        setLocalCatalogLastSyncedAt(syncedAt || '')
        return;
      }

      const [productsFromLocal, customersFromLocal] = await Promise.all([
        getLocalProductsBySlug(slug),
        getLocalCustomersBySlug(slug),
      ]);

      setLocalMenus(productsFromLocal);
      setLocalCustomers(customersFromLocal);
      const syncedAt = await getLocalCatalogLastSyncedAt(slug)
      setLocalCatalogLastSyncedAt(syncedAt || '')
    };

    void syncCatalog();
  }, [slug, serverUnavailable, menus, customers]);

  const refreshSyncQueueStatus = useCallback(async () => {
    try {
      const [summary, latestFailure] = await Promise.all([
        getSyncQueueSummary(),
        getLatestSyncFailureInfo(),
      ]);
      setSyncQueueSummary(summary);
      setSyncFailureInfo(latestFailure);
    } catch {
      setSyncQueueSummary({ total: 0, pending: 0, syncing: 0, failed: 0, synced: 0 });
      setSyncFailureInfo(null);
    }
  }, []);

  const triggerQueueSync = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      await refreshSyncQueueStatus();
      return;
    }

    setIsSyncingQueue(true);
    try {
      const result = await syncPendingTransactions();
      await refreshSyncQueueStatus();
      if (result?.pending && result.pending > 0 && result?.error) {
        toast.info(result.error);
      }
    } catch {
      toast.error('Unable to sync queued sales right now.');
    } finally {
      setIsSyncingQueue(false);
    }
  }, [refreshSyncQueueStatus]);

  useEffect(() => {
    const syncStatus = typeof navigator !== 'undefined' ? navigator.onLine : true;
    setOnlineStatus(syncStatus);
    void refreshSyncQueueStatus();

    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      setOnlineStatus(true);
      void triggerQueueSync();
    };

    const handleOffline = () => {
      setOnlineStatus(false);
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        void refreshSyncQueueStatus();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [refreshSyncQueueStatus, triggerQueueSync]);

  useEffect(() => {
    const loadPrintingSettings = async () => {
      try {
        const response = await fetch(`/api/settings/${slug}`)
        if (!response.ok) return
        const data = await response.json()
        const s = data?.settings || {}
        setEnableBusinessDateState(Boolean(s.enableBusinessDate))
        setPrintingSettingsState({
          receiptFontFamily: s.receiptFontFamily || 'monospace',
          receiptFontSize: Number(s.receiptFontSize) || 12,
          receiptFooterNote: s.receiptFooterNote || '',
        })
      } catch {
        // Keep defaults if settings fetch fails.
      }
    }

    if (slug) loadPrintingSettings()
  }, [slug])

  useEffect(() => {
    setEnableBusinessDateState(Boolean(enableBusinessDate))
  }, [enableBusinessDate])

  useEffect(() => {
    if (!enableBusinessDateState) {
      setBusinessDateInput(moment().format('YYYY-MM-DD'))
      setBusinessDateReason('')
    }
  }, [enableBusinessDateState])

  // Barcode scan handler
  const handleBarcodeScan = async (barcode) => {
    setScannerLoading(true);
    // Prevent rapid duplicate scans
    setShowScanner(false);
    try {
      const found = effectiveMenus.find(menu => menu.barcode === barcode);
      if (!found) {
        toast.error("Product not found for barcode: " + barcode);
        setScannerLoading(false);
        return;
      }
      // Check for duplicate in cart
      const cartItems = cart?.cartItems || cart || [];
      const alreadyInCart = cartItems.some(ci => ci.product === found._id);
      if (alreadyInCart) {
        toast.info("Product already in cart.");
        setScannerLoading(false);
        return;
      }
      // Add to cart
      const priceDetails = resolveSellingPriceDetails(found, effectiveSelectedCustomer, effectivePricingSettings);
      const newCartItem = {
        product: found._id,
        productId: String(found._id),
        name: found.name,
        productName: found.name,
        price: priceDetails.unitPrice,
        unitPrice: priceDetails.unitPrice,
        priceTypeId: priceDetails.priceTypeId || 'legacy',
        qty: 1,
        quantity: 1,
        amount: priceDetails.unitPrice,
        total: priceDetails.unitPrice,
        barcode: found.barcode
      };
      const updatedCart = { cartItems: [...cartItems, newCartItem] };
      localStorage.setItem('cart', JSON.stringify(updatedCart));
      setCart(updatedCart);
      toast.success("Product added to cart!");
    } catch (err) {
      toast.error("Scan error: " + (err?.message || err));
    }
    setScannerLoading(false);
  };

  useEffect(() => {
    setBusDate(bDate);
    setHotel(getHotel);
    if (getHotel && getHotel.length > 0) {
      setStore(getHotel[0]);
      localStorage.setItem('store', JSON.stringify(getHotel[0]));
    }
  }, [getHotel, bDate, setBusDate, setHotel, setStore]);

  useEffect(() => {
    if (state.success) {
      setLoading(false);
    }
  }, [state]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleCancel = useCallback(() => {
    localStorage.removeItem('cart');
    setCart({ cartItems: [] });
    setSelectedCustomerId('');
    setSelectedCustomer(null);
    setCreditSale(false);
    toast.success('Cart cleared');
  }, [setCart, setSelectedCustomer, setCreditSale]);

  const handleCustomerChange = useCallback((e) => {
    const customerId = e.target.value;
    setSelectedCustomerId(customerId);
    const customer = effectiveCustomers?.find(c => c._id === customerId);
    setSelectedCustomer(customer || null);
  }, [effectiveCustomers, setSelectedCustomer]);

  const handleCreditSale = useCallback(async () => {
    if (!selectedCustomerId) {
      toast.error('Please select a customer for credit sale');
      return;
    }

    const items = cart?.cartItems || cart || [];
    if (!items || items.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    // Show modal to ask about partial payment
    setShowCreditPaymentModal(true);
  }, [selectedCustomerId, cart]);

  const handleComplimentarySale = useCallback(() => {
    const items = cart?.cartItems || cart || [];
    if (!items || items.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    setCPayment(0);
    setPaymentMode('complimentary');
    setShowPaymentModal(true);
  }, [cart, setCPayment]);

  const openPaymentModal = useCallback(() => {
    const items = cart?.cartItems || cart || [];
    if (!items || items.length === 0) {
      toast.error('Cart is empty');
      return;
    }

    setCPayment(0);
    setPaymentMode('payment');
    setShowPaymentModal(true);
  }, [cart, setCPayment]);

  const printCartInvoice = useCallback(() => {
    const items = cart?.cartItems || cart || [];
    if (!items.length) {
      toast.error('Cart is empty');
      return;
    }

    let deliveryCost = 0;
    if (deliveryEnabled && window.confirm('Do you want to add delivery to this invoice?')) {
      const deliveryFeeInput = window.prompt('Enter the delivery fee for this invoice:', '0');
      const parsedDeliveryFee = Number(deliveryFeeInput);
      if (deliveryFeeInput !== null && Number.isFinite(parsedDeliveryFee) && parsedDeliveryFee >= 0) {
        deliveryCost = parsedDeliveryFee;
      } else if (deliveryFeeInput !== null) {
        toast.error('Delivery fee must be a non-negative number');
        return;
      }
    }
    let serviceChargeCost = 0;
    if (serviceChargeEnabled && window.confirm('Do you want to add a service charge to this invoice?')) {
      const serviceChargeInput = window.prompt('Enter the service charge amount:', '0');
      const parsedServiceCharge = Number(serviceChargeInput);
      if (serviceChargeInput !== null && Number.isFinite(parsedServiceCharge) && parsedServiceCharge >= 0) {
        serviceChargeCost = parsedServiceCharge;
      } else if (serviceChargeInput !== null) {
        toast.error('Service charge must be a non-negative number');
        return;
      }
    }
    let discountCost = 0;
    if (discountEnabled && window.confirm('Do you want to apply a discount to this invoice?')) {
      const discountTypeInput = window.prompt('Enter discount type: FIXED or PERCENT:', 'FIXED');
      if (discountTypeInput !== null) {
        const normalizedType = String(discountTypeInput).trim().toUpperCase()
        const isPercent = normalizedType === 'PERCENT'
        const discountInput = window.prompt(isPercent ? 'Enter discount percentage (0-100):' : 'Enter discount amount:', '0')
        const parsedDiscount = Number(discountInput)
        if (discountInput !== null && Number.isFinite(parsedDiscount) && parsedDiscount >= 0 && (!isPercent || parsedDiscount <= 100)) {
          const subtotal = items.reduce((sum, item) => (
            sum + Number(item.amount ?? item.total ?? ((item.price ?? item.unitPrice ?? 0) * (item.qty ?? item.quantity ?? 0)))
          ), 0)
          discountCost = isPercent ? subtotal * parsedDiscount / 100 : parsedDiscount
        } else if (discountInput !== null) {
          toast.error(isPercent ? 'Discount percentage must be between 0 and 100' : 'Discount amount must be a non-negative number')
          return
        }
      }
    }
    const subtotal = items.reduce((sum, item) => (
      sum + Number(item.amount ?? item.total ?? ((item.price ?? item.unitPrice ?? 0) * (item.qty ?? item.quantity ?? 0)))
    ), 0);

    setInvoiceData({
      orderNum: 'DRAFT',
      items,
      totalAmount: subtotal - discountCost + deliveryCost + serviceChargeCost,
      deliveryCost,
      serviceChargeCost,
      discountCost,
      paymentAmount: 0,
      creditAmount: subtotal - discountCost + deliveryCost + serviceChargeCost,
      bDate,
      customer: selectedCustomerData || null,
      isPreview: true,
    });
    setShowInvoiceModal(true);
  }, [cart, deliveryEnabled, serviceChargeEnabled, discountEnabled, selectedCustomerData, bDate]);

  const handleConfirmCreditPayment = useCallback(async ({ paymentAmount, creditAmount, paymentMethod, otherPaymentMethod, transferBank, transferReference, deliveryEnabled: addDelivery, deliveryCost, serviceChargeEnabled: addServiceCharge, serviceChargeCost, discountEnabled: addDiscount, discountCost, discountType }) => {
    const items = cart?.cartItems || cart || [];
    setShowCreditPaymentModal(false);
    setLoading(true);

    try {
      const response = await fetch('/api/credit-sale', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          slug,
          customerId: selectedCustomerId,
          cartItems: items,
          bDate: bDate,
          paymentAmount: paymentAmount,
          creditAmount: creditAmount,
          paymentMethod: paymentMethod,
          otherPaymentMethod,
          bankName: transferBank,
          reference: transferReference,
          deliveryEnabled: addDelivery,
          deliveryCost,
          serviceChargeEnabled: addServiceCharge,
          serviceChargeCost,
          discountEnabled: addDiscount,
          discountCost,
          discountType,
          allowDecimalQuantity,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.stockUpdates && Array.isArray(data.stockUpdates)) {
          // Update cart with current stock values
          const newCartItems = [];
          for (const ci of items) {
            const su = data.stockUpdates.find(u => String(u.product) === String(ci.product));
            if (su) {
              const newQty = Math.min(Number(ci.qty || 0), Number(su.qty || 0));
              if (newQty > 0) {
                newCartItems.push({ ...ci, qty: newQty, amount: (ci.price || 0) * newQty });
              }
            } else {
              newCartItems.push(ci);
            }
          }
          localStorage.setItem('cart', JSON.stringify({ cartItems: newCartItems }));
          setCart(JSON.parse(localStorage.getItem('cart')));
          toast.error(data.error + '. Cart updated from server stock values.');
        } else {
          toast.error(data.error || 'Failed to process credit sale');
        }
        setLoading(false);
        return;
      }

      // Success - clear cart immediately
      localStorage.removeItem('cart');
      setCart({ cartItems: [] });
      setSelectedCustomerId('');
      setSelectedCustomer(null);
      setCreditSale(false);
      
      // Show success message
      if (paymentAmount > 0) {
        toast.success(`Payment of ${currencyFormat(paymentAmount)} received. Credit of ${currencyFormat(creditAmount)} recorded.`);
      } else {
        toast.success('Credit sale completed successfully!');
      }
      
      // Show invoice modal
      setInvoiceData(data);
      setShowInvoiceModal(true);
      
      setLoading(false);
    } catch (error) {
      console.error('Credit sale error:', error);
      toast.error('Failed to process credit sale');
      setLoading(false);
    }
  }, [slug, selectedCustomerId, cart, bDate, setCart, setSelectedCustomer, setCreditSale, allowDecimalQuantity]);

  const printCreditInvoice = useCallback((data) => {
    const invoiceWindow = window.open('', '_blank');
    
    if (!invoiceWindow) {
      toast.error('Please allow popups to view the invoice');
      return;
    }
    
    const invoiceHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Credit Sale Invoice - ${data.orderNum}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 13px; padding: 20px; max-width: 800px; margin: 0 auto; }
          .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
          .header h1 { font-size: 24px; margin-bottom: 5px; }
          .header p { font-size: 12px; }
          .section { margin-bottom: 20px; }
          .section h2 { font-size: 14px; border-bottom: 1px solid #000; padding-bottom: 5px; margin-bottom: 10px; }
          .info-row { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 12px; }
          .info-label { font-weight: bold; }
          table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
          th, td { text-align: left; padding: 8px; font-size: 12px; border-bottom: 1px solid #ddd; }
          th { background-color: #f0f0f0; font-weight: bold; }
          .total-row { font-weight: bold; font-size: 14px; background-color: #f9f9f9; }
          .footer { text-align: center; border-top: 2px solid #000; padding-top: 10px; margin-top: 20px; font-size: 12px; }
          .credit-notice { background-color: #fff3cd; border: 2px solid #ffc107; padding: 15px; margin: 20px 0; text-align: center; font-weight: bold; }
          @media print {
            body {
              padding: 0;
              font-family: ${receiptFontFamily} !important;
              font-size: ${receiptFontSize}px !important;
            }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>${getHotel?.[0]?.name || 'Store Name'}</h1>
          <p>${getHotel?.[0]?.address || ''}</p>
          <p>Tel: ${getHotel?.[0]?.number || ''} | Email: ${getHotel?.[0]?.email || ''}</p>
        </div>

        <div class="credit-notice">
          CREDIT SALE INVOICE
        </div>

        <div class="section">
          <h2>Order Information</h2>
          <div class="info-row">
            <span class="info-label">Invoice #:</span>
            <span>${data.orderNum}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Date:</span>
            <span>${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Served By:</span>
            <span>${data.customer?.name || 'N/A'}</span>
          </div>
        </div>

        <div class="section">
          <h2>Customer Information</h2>
          <div class="info-row">
            <span class="info-label">Name:</span>
            <span>${data.customer?.name || ''}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Phone:</span>
            <span>${data.customer?.phone || ''}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Email:</span>
            <span>${data.customer?.email || ''}</span>
          </div>
          ${data.customer?.address ? `
          <div class="info-row">
            <span class="info-label">Address:</span>
            <span>${[
              data.customer.address.street,
              data.customer.address.city,
              data.customer.address.state,
              data.customer.address.zipCode
            ].filter(Boolean).join(', ')}</span>
          </div>
          ` : ''}
        </div>

        <div class="section">
          <h2>Items</h2>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th style="text-align: right;">Price</th>
                <th style="text-align: center;">Qty</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${data.items.map(item => `
                <tr>
                  <td>${item.name}</td>
                  <td style="text-align: right;">${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(item.price)}</td>
                  <td style="text-align: center;">${item.qty}</td>
                  <td style="text-align: right;">${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(item.amount)}</td>
                </tr>
              `).join('')}
              <tr class="total-row">
                <td colspan="3" style="text-align: right;">TOTAL AMOUNT:</td>
                <td style="text-align: right;">${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(data.totalAmount)}</td>
              </tr>
              <tr class="total-row" style="background-color: #d4edda;">
                <td colspan="3" style="text-align: right;">AMOUNT PAID:</td>
                <td style="text-align: right; color: #155724;">${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(data.paymentAmount || 0)}</td>
              </tr>
              <tr class="total-row" style="background-color: #fff3cd;">
                <td colspan="3" style="text-align: right;">BALANCE DUE:</td>
                <td style="text-align: right; color: #ff0000;">${new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(data.creditAmount || data.totalAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="footer">
          <p>Thank you for your business!</p>
          <p style="margin-top: 10px; font-size: 10px;">This is a computer-generated invoice</p>
          ${receiptSpecialNote ? `<p style="margin-top: 6px; font-size: 10px;">${receiptSpecialNote}</p>` : ''}
          <p style="margin-top: 8px; font-size: 10px; font-weight: bold;">Powered by www.marketbook.app</p>
          <p style="margin-top: 2px; font-size: 10px;">+2349076361669</p>
          <button class="no-print" onclick="window.print()" style="margin-top: 20px; padding: 10px 20px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">Print Invoice</button>
          <button class="no-print" onclick="window.close()" style="margin-top: 20px; padding: 10px 20px; background: #6c757d; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Close</button>
        </div>
      </body>
      </html>
    `;
    
    invoiceWindow.document.write(invoiceHTML);
    invoiceWindow.document.close();
    
    // Auto print after a short delay
    setTimeout(() => {
      invoiceWindow.print();
    }, 500);
  }, [getHotel, receiptSpecialNote, receiptFontFamily, receiptFontSize]);
     
  const handleSearch = useDebouncedCallback((e) => {
    const value = e.target.value;
    if (value && value.length > 2) {
      setItem(value);
    } else if (value === '') {
      setItem('');
    }
  }, 300);

    return(
      <>
        {/* Barcode Scanner Modal */}
        {showScanner && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60">
            <div className="bg-white rounded-lg shadow-lg p-4 relative w-[340px] max-w-full">
              <button
                className="absolute top-2 right-2 text-xl text-gray-600 hover:text-gray-900"
                onClick={() => setShowScanner(false)}
                aria-label="Close scanner"
              >×</button>
              <h2 className="text-lg font-semibold mb-2">Scan Barcode</h2>
              <div className="mb-2">
                <span className="text-xs text-gray-500">Point your camera at the product barcode</span>
              </div>
              <div>
                <BarcodeScanner
                  onScan={handleBarcodeScan}
                  onError={err => toast.error("Camera error: " + err)}
                />
              </div>
              {scannerLoading && <div className="mt-2 text-blue-600">Processing...</div>}
            </div>
          </div>
        )}
        {/* Main Container */}
        <div className='min-h-screen w-full bg-gray-50'>
          {/* Top Navigation Bar - Pass cart state */}
          <TopBar 
            slug={slug} 
            showCart={showCart} 
            setShowCart={setShowCart}
          />

          {serverUnavailable ? (
            <div className="mx-3 mt-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div>{serverErrorMessage || 'Server is unreachable. POS is running in local-first mode. Sales will be queued and synced later.'}</div>
              <div className="mt-1 text-xs text-amber-800">
                Local catalog last synced: {localCatalogLastSyncedLabel}
              </div>
            </div>
          ) : null}

          {/* Backdrop - Mobile only, semi-transparent overlay */}
          <div 
            className={`
              lg:hidden fixed inset-0 top-16 bg-black z-30 
              transition-opacity duration-300 ease-in-out
              ${showCart ? 'opacity-50 pointer-events-auto' : 'opacity-0 pointer-events-none'}
            `}
            onClick={() => setShowCart(false)}
            aria-hidden="true"
          />

          {/* Main Layout - Responsive Flex Container */}
          <div className="flex flex-row w-full min-h-[calc(100vh-4rem)]">
            
            {/* ==================== CART COMPONENT ==================== */}
            <aside 
              className={`
                fixed lg:static
                top-16 lg:top-0
                left-0
                h-[calc(100vh-4rem)] lg:h-auto
                w-full max-w-md lg:w-1/2 lg:max-w-none
                z-40 lg:z-0
                bg-white border-r
                shadow-2xl lg:shadow-none
                flex flex-col
                transition-transform duration-300 ease-in-out
                lg:translate-x-0
                ${showCart ? 'translate-x-0' : '-translate-x-full'}
              `}
              role="complementary"
              aria-label="Shopping Cart"
              aria-hidden={!showCart}
            >
              {/* Cart Header */}
              <header className="px-4 py-3 border-b bg-slate-100 shrink-0">
                <div className="flex justify-between items-center gap-3 mb-2">
                  <h2 className="text-xl font-semibold text-blue-800 shrink-0">Sales Cart</h2>
                  
                  {/* Customer Selection - Desktop/Tablet */}
                  <div className=" sm:flex flex-1 max-w-xs">
                    <select
                      value={selectedCustomerId}
                      onChange={handleCustomerChange}
                      className="w-full px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                    >
                      <option value="">Walk-in Customer</option>
                      {effectiveCustomers?.map((customer) => (
                        <option key={customer._id} value={customer._id}>
                          {customer.name} - {customer.phone}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Close button - Mobile only */}
                  <button 
                    onClick={() => setShowCart(false)} 
                    className="lg:hidden text-3xl text-gray-600 hover:text-gray-900 w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-200 transition-colors shrink-0"
                    aria-label="Close cart"
                  >
                    ×
                  </button>
                </div>

                {selectedCustomerData ? (
                  <div className="mt-3 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 p-4 text-white shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-[0.2em] text-emerald-100">Customer Wallet</p>
                        <p className="mt-1 text-sm font-semibold">{selectedCustomerData?.name}</p>
                      </div>
                      <div className="rounded-lg bg-white/15 p-2 backdrop-blur-sm">
                        <Wallet className="w-5 h-5" />
                      </div>
                    </div>
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <div className="rounded-lg bg-white/10 px-3 py-3">
                        <p className="text-xs text-emerald-100">Wallet Balance</p>
                        <p className="mt-1 text-lg font-bold">{currencyFormat(selectedCustomerWalletBalance)}</p>
                      </div>
                      <div className="rounded-lg bg-white/10 px-3 py-3">
                        <p className="text-xs text-emerald-100">Available Wallet</p>
                        <p className="mt-1 text-lg font-bold">{currencyFormat(selectedCustomerWalletBalance)}</p>
                      </div>
                    </div>
                  </div>
                ) : null}
              </header>
              
              {/* Cart Items Scroll Area */}
              <div className="flex-1 overflow-auto">
                <ScrollArea type="always" scrollbars="vertical" className="h-full">
                  <Cart allowPriceAdjustment={allowPriceAdjustment} allowDecimalQuantity={allowDecimalQuantity} />
                </ScrollArea>
              </div>
              
              {/* Cart Total */}
              <div className="border-t bg-white shrink-0">
                <CartTotal pays={pays} referrerBonusPercentage={referrerBonusPercentage} />
              </div>
              
              {/* Cart Actions */}
              <div className='bg-blue-100/50 w-full border-t shrink-0'>          
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap p-3 gap-2 justify-between items-center text-xs sm:text-sm font-bold">
                  <button 
                    onClick={handleCancel} 
                    className='bg-red-700 text-white px-3 py-2 rounded-lg uppercase hover:bg-red-800 transition-colors'
                    aria-label="Clear cart"
                  >
                    Clear Cart
                  </button>
                  
                  {allowCreditSales && (
                    <button 
                      onClick={handleCreditSale}
                      disabled={loading}
                      className='bg-orange-600 text-white px-3 py-2 rounded-lg uppercase hover:bg-orange-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center gap-2'
                      aria-label="Credit sale"
                    >
                      {loading ? (
                        <>
                          <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Processing...
                        </>
                      ) : (
                        'Credit Sale'
                      )}
                    </button>
                  )}

                 
                     {allowComplimentarySale && (
                      <button
                        onClick={handleComplimentarySale}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-violet-600 text-white rounded-xl hover:bg-violet-700 transition-all shadow-lg hover:shadow-xl"
                        aria-label="Complimentary sale"
                      >
                        <Receipt className="w-5 h-5" />
                        Complimentary
                      </button>
                    )}
                  
                  <button 
                    onClick={openPaymentModal}
                    className='bg-green-700 text-white px-3 py-2 rounded-lg uppercase hover:bg-green-800 transition-colors'
                    aria-label="Make payment"
                  >
                    Make Payment
                  </button>

                  {printInvoiceEnabled && (
                  <button
                    onClick={printCartInvoice}
                    className="bg-blue-700 text-white px-3 py-2 rounded-lg uppercase hover:bg-blue-800 transition-colors flex items-center justify-center gap-2"
                    aria-label="Print invoice without saving"
                  >
                    <Receipt className="w-4 h-4" />
                    Print Invoice
                  </button>
                  )}
                  
                  {/* Receipt button - Hidden
                  <Popover>
                    <PopoverTrigger asChild>
                      <button 
                        className='bg-black text-white px-3 py-2 rounded-lg uppercase hover:bg-gray-800 transition-colors'
                        aria-label="View receipt"
                      >
                        Receipt
                      </button>
                    </PopoverTrigger>
                    <PopoverContent> 
                      <PrintPage cart={sales} payment={payment} deliveryEnabled={deliveryEnabled} serviceChargeEnabled={serviceChargeEnabled} />
                    </PopoverContent>
                  </Popover>
                  */}
                </div> 
              </div>
            </aside>

            {/* ==================== MENU PANEL ==================== */}
            <main className="w-full lg:w-1/2 bg-white flex flex-col">
              {/* Search Bar */}
              <div className='p-3 border-b bg-slate-200 sticky top-0 z-10 shrink-0'>
                <div className="flex items-center justify-between gap-3 w-full md:w-3/4 xl:w-2/3 mx-auto mb-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${onlineStatus ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      <span className={`h-2 w-2 rounded-full ${onlineStatus ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                      {onlineStatus ? 'Online' : 'Offline'}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${localCatalogFreshness.classes}`} title="Local catalog freshness">
                      Catalog ({localCatalogFreshness.status}): {localCatalogLastSyncedLabel}
                    </span>
                    {syncQueueSummary.pending > 0 && (
                      <button
                        type="button"
                        onClick={triggerQueueSync}
                        disabled={isSyncingQueue}
                        className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-1 text-sky-700 hover:bg-sky-200 disabled:opacity-60"
                      >
                        {isSyncingQueue ? 'Syncing...' : `${syncQueueSummary.pending} queued`}
                      </button>
                    )}
                  </div>
                  {syncQueueSummary.failed > 0 && (
                    <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                      {syncQueueSummary.failed} failed
                    </span>
                  )}
                </div>
                {syncQueueSummary.failed > 0 && dbRetryIssue && (
                  <div className="w-full md:w-3/4 xl:w-2/3 mx-auto mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    DB unavailable, auto-retrying. Next retry: {syncRetryLabel}.
                  </div>
                )}
                <div className="flex items-center border border-gray-400 w-full md:w-3/4 xl:w-2/3 rounded-lg p-2 mx-auto bg-white shadow-sm">
                  <MdSearch className="text-gray-500 text-2xl flex-shrink-0" />
                  <input 
                    type="text" 
                    ref={inputRef} 
                    placeholder="Search Item or scan barcode"
                    name="code" 
                    onChange={handleSearch}   
                    className="w-full outline-none focus:ring-0 bg-transparent px-2 text-base"
                    aria-label="Search products"
                  />     
                  <button
                    className="ml-2 px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-semibold hover:bg-blue-700"
                    onClick={() => setShowScanner(true)}
                    aria-label="Open barcode scanner"
                  >Scan</button>
                </div>
                {allowPriceTypeSelection && availablePriceTypes.length > 0 && (
                  <div className="w-full md:w-3/4 xl:w-2/3 mx-auto mt-2">
                    <label htmlFor="pos-price-type" className="block text-xs font-semibold text-gray-700 mb-1">
                      Price Type
                    </label>
                    <select
                      id="pos-price-type"
                      value={selectedPriceTypeId}
                      onChange={(e) => setSelectedPriceTypeId(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    >
                      <option value="">Store default</option>
                      {availablePriceTypes.map((pt) => (
                        <option key={pt.id} value={pt.id}>
                          {pt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {enableBusinessDateState && (
                  <div className="w-full md:w-3/4 xl:w-2/3 mx-auto mt-2">
                    <label htmlFor="pos-business-date" className="block text-xs font-semibold text-gray-700 mb-1">
                      Business Date
                    </label>
                    <input
                      id="pos-business-date"
                      type="date"
                      value={businessDateInput}
                      onChange={(e) => setBusinessDateInput(e.target.value)}
                      max={moment().format('YYYY-MM-DD')}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    />
                    {isBackdatedBusinessDate && (
                      <div className="mt-2">
                        <label htmlFor="pos-business-date-reason" className="block text-xs font-semibold text-gray-700 mb-1">
                          Backdate Reason
                        </label>
                        <input
                          id="pos-business-date-reason"
                          type="text"
                          value={businessDateReason}
                          onChange={(e) => setBusinessDateReason(e.target.value)}
                          placeholder="Reason for using yesterday's business date"
                          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Menu Items Grid */}
              <div className='flex-1 overflow-auto'>
                <Box p="3" className="h-full">
                  <Heading size="4" mb="3" trim="start" align="center" className="text-lg font-semibold text-gray-800">
                    Select Item
                  </Heading>
                  <ScrollArea type="always" scrollbars="vertical" className="h-full"> 
                    <CommonListing
                      data={filteredProducts}
                      orderRcpt={orderRcpt}
                      selectedCustomer={effectiveSelectedCustomer}
                      pricingSettings={effectivePricingSettings}
                    />
                  </ScrollArea>
                </Box> 
              </div>
            </main>

          </div>
        </div>

        {/* Invoice Modal */}
        <InvoiceModal
          isOpen={showInvoiceModal}
          onClose={() => setShowInvoiceModal(false)}
          invoiceData={invoiceData}
          storeInfo={getHotel?.[0]}
          printingSettings={printingSettingsState}
          deliveryEnabled={deliveryEnabled}
          serviceChargeEnabled={serviceChargeEnabled}
        />

        {/* Payment Modal */}
        <PosPaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false)
            setPaymentMode('payment')
          }}
          rcpt={orderRcpt}
          cartValue={cartValue}
          cart={cart}
          order={order}
          busDate={bDate}
          businessDateReason={businessDateReason}
          isBackdatedBusinessDate={isBackdatedBusinessDate}
          location={location}
          user={user || { name: 'Cashier' }}
          store={getHotel?.[0]}
          slug={slug}
          pathname={pathname}
          isComplimentary={paymentMode === 'complimentary'}
          allowDecimalQuantity={allowDecimalQuantity}
          printingSettings={printingSettingsState}
          customer={selectedCustomerData}
          allowDelivery={deliveryEnabled}
          allowServiceCharge={serviceChargeEnabled}
          allowDiscount={discountEnabled}
          otherPaymentMethods={otherPaymentMethods}
          bankNames={bankNames}
          onSuccess={() => {
            localStorage.removeItem('cart')
            setCart({ cartItems: [] })
            setSelectedCustomerId('')
            setSelectedCustomer(null)
            setCreditSale(false)
            setPaymentMode('payment')
          }}
        />

        {/* Credit Payment Modal */}
        <CreditPaymentModal
          isOpen={showCreditPaymentModal}
          onClose={() => setShowCreditPaymentModal(false)}
          totalAmount={cartValue}
          customerName={selectedCustomerData?.name || 'Customer'}
          customer={selectedCustomerData}
          otherPaymentMethods={otherPaymentMethods}
          bankNames={bankNames}
          allowDelivery={deliveryEnabled}
          allowServiceCharge={serviceChargeEnabled}
          allowDiscount={discountEnabled}
          onConfirm={handleConfirmCreditPayment}
        />
      </>
    )
}
export default PosPage