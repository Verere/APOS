import React from 'react'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/auth'
import { redirect } from 'next/navigation'
import OverViewPage from '@/components/overViewPage.js'
import { fetchAllOrders, fetchAllstoreMembers, fetchProducts } from '@/actions/fetch'
import connectDB from '@/utils/connectDB'
import Expense from '@/models/expense'
import Customer from '@/models/customer'
import Order from '@/models/order'
import CreditPayment from '@/models/creditPayment'
import WalletTransaction from '@/models/walletTransaction'
import InventoryTransaction from '@/models/models/InventoryTransaction'
import StoreMembership from '@/models/storeMembership'
import Store from '@/models/store'
import User from '@/models/user'
import UserSubscription from '@/models/userSubscription'
import StoreSettings from '@/models/storeSettings'
import { getProductSalesAmount } from '@/lib/orderAmounts'

const DashBoardPage = async ({ params, searchParams }) => {
  const session = await getServerSession(authOptions)
  
  if (!session || !session.user) {
    redirect('/login')
  }

  const { slug } = await params
  const resolvedSearchParams = await searchParams
  const monthParam = resolvedSearchParams?.month
  const dateParam = resolvedSearchParams?.date

  const isValidMonthParam = typeof monthParam === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam)
  const isValidDateParam = typeof dateParam === 'string' && (() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) return false
    const [year, month, day] = dateParam.split('-').map(Number)
    const parsedDate = new Date(year, month - 1, day)
    return parsedDate.getFullYear() === year && parsedDate.getMonth() === month - 1 && parsedDate.getDate() === day
  })()
  const filterMode = isValidMonthParam ? 'month' : 'date'
  const today = new Date()
  const todayValue = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const selectedDate = isValidDateParam ? dateParam : todayValue
  const selectedDateValue = new Date(`${selectedDate}T00:00:00`)
  const selectedMonth = isValidMonthParam ? monthParam : selectedDate.slice(0, 7)
  const selectedMonthDate = new Date(`${selectedMonth}-01T00:00:00`)
  const selectedYear = selectedMonthDate.getFullYear()
  const selectedMonthIndex = selectedMonthDate.getMonth()
  const selectedMonthLabel = selectedMonthDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })
  const selectedPeriodLabel = filterMode === 'month'
    ? selectedMonthLabel
    : selectedDateValue.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  // Check store membership and role
  await connectDB()
  const store = await Store.findOne({ slug }).lean()
  if (!store) {
    redirect('/dashboard')
  }
  const storeSettings = await StoreSettings.findOne({ slug }).select('deliveryEnabled serviceChargeEnabled discountEnabled').lean()
  const deliveryEnabled = storeSettings?.deliveryEnabled === true

  const membership = await StoreMembership.findOne({
    userId: session.user.id,
    storeId: store._id,
    isDeleted: { $ne: true }
  }).lean()

  if (!membership) {
    redirect('/dashboard')
  }

  // Check subscription status based on role
  // For OWNER: check their own subscription
  // For MANAGER/CASHIER: check store owner's subscription (store.user)
  let ownerToCheck = membership.role === 'OWNER' ? session.user.id : store.user

  const owner = await User.findById(ownerToCheck).populate('currentSubscription')

  // Also check subscriptions directly
  const directSubscription = await UserSubscription.findOne({
    userId: ownerToCheck,
    status: { $in: ['ACTIVE', 'TRIAL'] }
  }).sort({ createdAt: -1 })



  const hasActiveSubscription = (owner?.currentSubscription && 
    ['ACTIVE', 'TRIAL'].includes(owner.currentSubscription.status)) ||
    directSubscription


  // If owner has no active subscription
  if (!hasActiveSubscription) {
    if (membership.role === 'OWNER') {
      redirect('/subscription')
    }

    // For cashiers and managers, show subscription error message
    const subscriptionStatus = owner?.currentSubscription?.status || 'NONE'
    const message = subscriptionStatus === 'EXPIRED' 
      ? 'Subscription Expired' 
      : 'No Active Subscription'

    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 p-8 text-center">
          <div className="mb-6">
            <svg className="w-20 h-20 mx-auto text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">{message}</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            The store owner's subscription has {subscriptionStatus === 'EXPIRED' ? 'expired' : 'not been activated'}. 
            Please contact the store owner to renew the subscription.
          </p>
          <div className="text-sm text-gray-500 dark:text-gray-500 mb-6">
            Store: <span className="font-semibold">{slug}</span>
          </div>
          <a 
            href="/dashboard" 
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md hover:shadow-lg transition-all duration-200"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Dashboard
          </a>
        </div>
      </div>
    )
  }

  // Redirect cashiers to POS
  if (membership.role === 'CASHIER') {
    redirect(`/${slug}/pos`)
  }

 

   // Fetch stats - Pass slug directly as a string, not as an object
  const users = await fetchAllstoreMembers(slug) || []
  const products = await fetchProducts(slug) || []

  const periodStart = filterMode === 'month'
    ? new Date(selectedYear, selectedMonthIndex, 1)
    : new Date(selectedDateValue.getFullYear(), selectedDateValue.getMonth(), selectedDateValue.getDate())
  const periodEnd = filterMode === 'month'
    ? new Date(selectedYear, selectedMonthIndex + 1, 0, 23, 59, 59, 999)
    : new Date(selectedDateValue.getFullYear(), selectedDateValue.getMonth(), selectedDateValue.getDate(), 23, 59, 59, 999)
  const orders = await fetchAllOrders(slug, {
    createdAtFrom: periodStart,
    createdAtTo: periodEnd,
  }) || []
  
  const periodExpenses = await Expense.find({
    storeId: store._id,
    slug: slug,
    isCancelled: false,
    status: { $ne: 'rejected' },
    createdAt: { $gte: periodStart, $lte: periodEnd }
  }).sort({ createdAt: -1 }).lean()
  
  const totalExpenses = periodExpenses.reduce((sum, expense) => sum + (expense.amount || 0), 0)

  // Aggregate total wallet balance across all store customers
  const walletAgg = await Customer.aggregate([
    { $match: { storeId: store._id, isDeleted: { $ne: true } } },
    { $group: { _id: null, total: { $sum: '$walletBalance' } } }
  ])
  const totalWalletBalance = walletAgg[0]?.total || 0
  console.log('Total expenses for selected period:', totalExpenses, 'from', periodExpenses.length, 'expenses')

  // Debug logging
  console.log('Total orders fetched:', orders.length)
  console.log('Selected period:', periodStart, periodEnd)
  
  const filteredOrders = Array.isArray(orders) 
    ? orders.filter(order => {
        if (!order.createdAt) return false
        const orderDate = new Date(order.createdAt)
        const isInRange = orderDate >= periodStart && orderDate <= periodEnd
        if (isInRange) {
          console.log('Order found in selected period:', {
            date: orderDate,
            amount: getProductSalesAmount(order)
          })
        }
        return isInRange
      })
    : []

  console.log('Orders in selected period:', filteredOrders.length)

  const [cancelledOrders, inventoryTransactions, creditPayments, storeCustomers] = await Promise.all([
    Order.find({
      slug,
      isCancelled: true,
      cancelledAt: { $gte: periodStart, $lte: periodEnd }
    })
      .select('_id orderNum customerName orderName cancelledBy cancellationReason cancelledAt')
      .sort({ cancelledAt: -1 })
      .limit(10)
      .lean(),
    InventoryTransaction.find({
      slug,
      type: { $nin: ['SALE', 'COMPLEMENTARY'] },
      createdAt: { $gte: periodStart, $lte: periodEnd }
    })
      .select('productId type quantity notes createdAt')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean(),
    CreditPayment.find({
      storeId: store._id,
      paymentDate: { $gte: periodStart, $lte: periodEnd }
    })
      .select('customerId amount paymentMethod recordedBy paymentDate receiptNumber')
      .populate('customerId', 'name')
      .sort({ paymentDate: -1 })
      .limit(10)
      .lean(),
    Customer.find({ storeId: store._id, isDeleted: { $ne: true } })
      .select('_id name')
      .lean()
  ])

  const walletTransactions = storeCustomers.length
    ? await WalletTransaction.find({
        customer: { $in: storeCustomers.map((customer) => customer._id) },
        type: { $in: ['Deposit', 'Refund', 'Adjustment'] },
        createdAt: { $gte: periodStart, $lte: periodEnd }
      })
        .select('customer type amount paymentMethod remarks createdBy createdAt')
        .sort({ createdAt: -1 })
        .limit(10)
        .lean()
    : []

  const customerNames = new Map(storeCustomers.map((customer) => [
    String(customer._id),
    customer.name
  ]))
  const productNames = new Map(
    (Array.isArray(products) ? products : []).map((product) => [
      String(product._id),
      { name: product.name, unit: product.unit }
    ])
  )

  const activityEvents = [
    ...filteredOrders.slice(0, 10).map((order) => {
      const customerName = order.customerName || order.orderName || 'Walk-in customer'
      const isComplimentary = String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY'
      const orderAmount = Number(order.totalAmount)
      const amount = Number.isFinite(orderAmount)
        ? orderAmount
        : Math.max(0, getProductSalesAmount(order) - (Number(order.discountCost) || 0)) +
          (Number(order.deliveryCost) || 0) +
          (Number(order.serviceChargeCost) || 0)

      return {
        id: `order-${order._id}`,
        type: 'sale',
        title: isComplimentary
          ? 'Complimentary sale'
          : Number(order.bal) > 0 ? 'Credit sale recorded' : 'Sale recorded',
        description: `${order.orderNum ? `Order #${order.orderNum} · ` : ''}${customerName}`,
        actor: order.soldBy || '',
        amount,
        occurredAt: order.createdAt
      }
    }),
    ...cancelledOrders.map((order) => ({
      id: `cancelled-${order._id}`,
      type: 'cancelled',
      title: 'Order cancelled',
      description: `${order.orderNum ? `Order #${order.orderNum} · ` : ''}${order.customerName || order.orderName || 'Walk-in customer'}${order.cancellationReason ? ` · ${order.cancellationReason}` : ''}`,
      actor: order.cancelledBy || '',
      occurredAt: order.cancelledAt
    })),
    ...periodExpenses.slice(0, 10).map((expense) => ({
      id: `expense-${expense._id}`,
      type: 'expense',
      title: 'Expense recorded',
      description: expense.Description || 'Store expense',
      actor: expense.user || '',
      amount: Number(expense.amount) || 0,
      occurredAt: expense.createdAt
    })),
    ...inventoryTransactions.map((transaction) => {
      const product = productNames.get(String(transaction.productId))
      const quantity = Number(transaction.quantity) || 0
      const quantityLabel = `${quantity > 0 ? '+' : ''}${quantity}${product?.unit ? ` ${product.unit}` : ''}`
      const activityType = {
        RESTOCK: 'Stock restocked',
        ADJUSTMENT: 'Stock adjusted',
        RETURN: 'Stock returned',
        DAMAGED: 'Stock marked damaged',
        EXPIRED: 'Stock marked expired',
        TRANSFER_IN: 'Stock transferred in',
        TRANSFER_OUT: 'Stock transferred out'
      }[transaction.type] || 'Inventory updated'

      return {
        id: `inventory-${transaction._id}`,
        type: 'inventory',
        title: activityType,
        description: `${product?.name || 'Product'} · ${quantityLabel}${transaction.notes ? ` · ${transaction.notes}` : ''}`,
        occurredAt: transaction.createdAt
      }
    }),
    ...creditPayments.map((payment) => ({
      id: `credit-payment-${payment._id}`,
      type: 'credit-payment',
      title: 'Credit payment received',
      description: `${payment.customerId?.name || 'Customer'} · ${payment.paymentMethod || 'Payment'}`,
      actor: payment.recordedBy || '',
      amount: Number(payment.amount) || 0,
      occurredAt: payment.paymentDate || payment.createdAt
    })),
    ...walletTransactions.map((transaction) => ({
      id: `wallet-${transaction._id}`,
      type: 'wallet',
      title: `Customer wallet ${String(transaction.type || '').toLowerCase()}`,
      description: `${customerNames.get(String(transaction.customer)) || 'Customer'}${transaction.paymentMethod ? ` · ${transaction.paymentMethod}` : ''}${transaction.remarks ? ` · ${transaction.remarks}` : ''}`,
      actor: transaction.createdBy || '',
      amount: Number(transaction.amount) || 0,
      occurredAt: transaction.createdAt
    }))
  ]
    .filter((activity) => activity.occurredAt && !Number.isNaN(new Date(activity.occurredAt).getTime()))
    .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt))
    .slice(0, 8)
    .map((activity) => ({
      ...activity,
      occurredAt: new Date(activity.occurredAt).toISOString()
    }))

  const grossProductSales = filteredOrders.reduce((sum, order) => sum + getProductSalesAmount(order), 0)
  const totalDiscount = filteredOrders.reduce((sum, order) => {
    if (order.isCancelled || String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY') return sum
    return sum + Math.max(0, Number(order.discountCost) || 0)
  }, 0)
  const totalRevenue = Math.max(0, grossProductSales - totalDiscount)

  const totalDelivery = deliveryEnabled
    ? filteredOrders.reduce((sum, order) => {
        if (order.isCancelled || String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY') return sum
        return sum + Math.max(0, Number(order.deliveryCost) || 0)
      }, 0)
    : 0
  const totalServiceCharge = filteredOrders.reduce((sum, order) => {
    if (order.isCancelled || String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY') return sum
    return sum + (Number(order.serviceChargeCost) || 0)
  }, 0)
  
  console.log('Total Revenue:', totalRevenue)
  
  // Calculate total profit from stored profit in orders
  const totalProfit = filteredOrders.reduce((sum, order) => {
    // Use stored profit field if available, otherwise calculate from items
    if (order.profit !== undefined && order.profit !== null) {
      return sum + order.profit
    }
    
    // Fallback: calculate from items if profit field not available (old orders)
    if (!order.items || !Array.isArray(order.items)) return sum
    
    const orderProfit = order.items.reduce((itemSum, item) => {
      // Use stored item profit if available
      if (item.profit !== undefined && item.profit !== null) {
        return itemSum + item.profit
      }
      
      // Fallback calculation
      const price = item.unitPrice ?? item.price ?? 0
      const cost = item.cost || 0
      const quantity = item.quantity ?? item.qty ?? 0
      return itemSum + ((price - cost) * quantity)
    }, 0)
    
    return sum + orderProfit
  }, 0)
  const discountedTotalProfit = totalProfit - totalDiscount
  
  console.log('Total Profit:', totalProfit)
  
  const totalOrders = filteredOrders.length

  const stats = {
    totalRevenue,
    totalDiscount,
    totalDelivery,
    totalServiceCharge,
    totalOrders,
    totalProfit: discountedTotalProfit,
    totalExpenses,
    totalWalletBalance,
    totalUsers: Array.isArray(users) ? users.length : 0,
    totalProducts: Array.isArray(products) ? products.length : 0,
  }

  // Prepare sales data for the selected period.
  const dailySalesData = []
  const daysInMonth = filterMode === 'month'
    ? periodEnd.getDate()
    : selectedDateValue.getDate()
  
  const firstDay = filterMode === 'month' ? 1 : selectedDateValue.getDate()
  for (let day = firstDay; day <= daysInMonth; day++) {
    const dayOrders = filteredOrders.filter(order => {
      const orderDate = new Date(order.createdAt)
      return orderDate.getDate() === day
    })
    
    const dayRevenue = dayOrders.reduce((sum, order) => {
      const discount = order.isCancelled || String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY'
        ? 0
        : Math.max(0, Number(order.discountCost) || 0)
      return sum + Math.max(0, getProductSalesAmount(order) - discount)
    }, 0)
    
    dailySalesData.push({
      day: day.toString(),
      date: filterMode === 'month'
        ? `${day}/${selectedMonthIndex + 1}`
        : selectedDateValue.toLocaleDateString('en-US'),
      revenue: dayRevenue,
      orders: dayOrders.length
    })
  }

  const recentOrders = Array.isArray(filteredOrders)
    ? filteredOrders
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)) // Sort by date, newest first
    .slice(0, 5) // Take first 5 (most recent)
    .map(order => ({
      id: order._id.toString(),
      customer: order.customerName || order.orderName || 'Walk-in-Customer',
      date: new Date(order.createdAt).toLocaleDateString(),
      amount: Math.max(0, getProductSalesAmount(order) - (
        order.isCancelled || String(order.transactionType || '').toUpperCase() === 'COMPLIMENTARY'
          ? 0
          : Math.max(0, Number(order.discountCost) || 0)
      )),
      status: order.status || 'pending',
    }))
:[]
  return (
    <OverViewPage 
      slug={slug} 
      user={session.user} 
      stats={stats} 
      recentOrders={recentOrders}
      salesData={dailySalesData}
      recentActivity={activityEvents}
      selectedMonth={selectedMonth}
      selectedMonthLabel={selectedMonthLabel}
      filterMode={filterMode}
      selectedDate={selectedDate}
      selectedPeriodLabel={selectedPeriodLabel}
      deliveryEnabled={deliveryEnabled}
      serviceChargeEnabled={storeSettings?.serviceChargeEnabled === true}
      discountEnabled={storeSettings?.discountEnabled === true}
    />
  )
}

export default DashBoardPage