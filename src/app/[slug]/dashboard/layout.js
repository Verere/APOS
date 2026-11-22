import { getServerSession } from 'next-auth'
import { redirect } from 'next/navigation'
import { authOptions } from '@/auth'
import connectDB from '@/utils/connectDB'
import StoreMembership from '@/models/storeMembership'
import Store from '@/models/store'
import Product from '@/models/product'
import Customer from '@/models/customer'
import Expense from '@/models/expense'
import UserSubscription from '@/models/userSubscription'
import StoreSettings from '@/models/storeSettings'
import DashboardLayoutClient from '@/components/dashboard/DashboardLayoutClient'
import { syncProductsWithInventory } from '@/actions/fetch'
import { isDatabaseConnectivityError } from '@/lib/dbError'

export default async function DashboardLayout({ children, params }) {
  const { slug } = await params
  
  // Check authentication
  const session = await getServerSession(authOptions)
  if (!session || !session.user) {
    redirect('/login')
  }

  let store = null
  let membership = null

  try {
    // Verify user has access to this store
    await connectDB()
    
    store = await Store.findOne({ slug }).lean()
    if (!store) {
      redirect('/dashboard')
    }

    membership = await StoreMembership.findOne({
      userId: session.user.id,
      storeId: store._id,
    }).lean()

    if (!membership) {
      redirect('/dashboard')
    }

    // Authorization: Only owner and manager can access dashboard
    const allowedRoles = ['OWNER', 'MANAGER']
    if (!allowedRoles.includes(membership.role)) {
      redirect(`/${slug}`)
    }
  } catch (error) {
    if (isDatabaseConnectivityError(error)) {
      return (
        <main className="min-h-screen bg-slate-100 text-slate-900 flex items-center justify-center px-6">
          <div className="max-w-md w-full rounded-2xl border border-amber-200 bg-amber-50 shadow-lg p-6 text-center">
            <h1 className="text-2xl font-bold mb-3 text-amber-900">Database Temporarily Unavailable</h1>
            <p className="text-sm text-amber-800 mb-2">
              Unable to load dashboard right now because server connectivity is unstable.
            </p>
            <p className="text-xs text-amber-700">
              Please check internet connection and try again.
            </p>
          </div>
        </main>
      )
    }

    throw error
  }

  // Sync products with inventory transactions after login
  try {
    await syncProductsWithInventory(slug)
  } catch (error) {
    console.error('Error syncing inventory:', error)
    // Don't block page load if sync fails
  }

  const [lowStockProducts, creditCustomers, pendingExpenses, subscription, notificationSettings] = await Promise.all([
    Product.find({
      slug,
      isDeleted: { $ne: true },
      reOrder: { $exists: true, $ne: null },
      $expr: { $lte: ['$qty', '$reOrder'] },
    })
      .select('name qty reOrder updatedAt')
      .sort({ qty: 1 })
      .limit(10)
      .lean(),
    Customer.find({
      storeId: store._id,
      isDeleted: { $ne: true },
      creditLimit: { $gt: 0 },
      outstandingBalance: { $gt: 0 },
      $expr: {
        $gte: ['$outstandingBalance', { $multiply: ['$creditLimit', 0.8] }],
      },
    })
      .select('name creditLimit outstandingBalance updatedAt')
      .sort({ outstandingBalance: -1 })
      .limit(10)
      .lean(),
    Expense.find({
      storeId: store._id,
      isCancelled: { $ne: true },
      status: { $in: ['pending', null, ''] },
    })
      .select('Description createdAt')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    store.user
      ? UserSubscription.findOne({ userId: store.user })
          .select('status endDate')
          .sort({ createdAt: -1 })
          .lean()
      : null,
    StoreSettings.findOne({ storeId: store._id })
      .select('lowStockAlerts paymentAlerts')
      .lean(),
  ])

  const notifications = [
    ...(notificationSettings?.lowStockAlerts !== false ? lowStockProducts : []).map((product) => ({
      id: `stock-${product._id}-${Number(product.qty) <= 0 ? 'out' : 'low'}`,
      title: Number(product.qty) <= 0 ? 'Product out of stock' : 'Low stock',
      message: `${product.name}: ${Math.max(0, Number(product.qty) || 0)} left (reorder at ${Number(product.reOrder) || 0})`,
      href: `/${slug}/dashboard/products/product-table?adjustProduct=${encodeURIComponent(String(product._id))}`,
      severity: Number(product.qty) <= 0 ? 'critical' : 'warning',
    })),
    ...(notificationSettings?.paymentAlerts !== false ? creditCustomers : []).map((customer) => ({
      id: `credit-${customer._id}-${Number(customer.outstandingBalance) >= Number(customer.creditLimit) ? 'limit' : 'near'}`,
      title: Number(customer.outstandingBalance) >= Number(customer.creditLimit)
        ? 'Customer credit limit reached'
        : 'Customer nearing credit limit',
      message: `${customer.name}: ${Math.round((Number(customer.outstandingBalance) / Number(customer.creditLimit)) * 100)}% of limit used`,
      href: `/${slug}/dashboard/customers`,
      severity: Number(customer.outstandingBalance) >= Number(customer.creditLimit) ? 'critical' : 'warning',
    })),
    ...pendingExpenses.map((expense) => ({
      id: `expense-${expense._id}`,
      title: 'Expense awaiting approval',
      message: expense.Description || 'Review a pending expense',
      href: `/${slug}/dashboard/expense/table`,
      severity: 'warning',
    })),
  ]

  if (subscription) {
    const endTime = new Date(subscription.endDate).getTime()
    const daysRemaining = Math.ceil((endTime - Date.now()) / 86400000)
    if (subscription.status === 'EXPIRED' || (['ACTIVE', 'TRIAL'].includes(subscription.status) && daysRemaining <= 7)) {
      notifications.push({
        id: `subscription-${subscription.status}-${subscription.endDate?.toISOString?.() || subscription.endDate}`,
        title: subscription.status === 'EXPIRED' || daysRemaining < 0
          ? 'Store subscription expired'
          : 'Store subscription expiring soon',
        message: subscription.status === 'EXPIRED' || daysRemaining < 0
          ? 'Renew the store subscription to avoid interruption.'
          : daysRemaining === 0
            ? 'The store subscription expires today.'
            : `The store subscription expires in ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}.`,
        href: '/subscription',
        severity: subscription.status === 'EXPIRED' || daysRemaining < 0 ? 'critical' : 'warning',
      })
    }
  }

  notifications.sort((a, b) => {
    const severityRank = { critical: 0, warning: 1, info: 2 }
    return severityRank[a.severity] - severityRank[b.severity]
  })

  // Prepare user data for client component
  const userData = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image,
  }

  // Prepare store data for client component
  const storeData = {
    _id: store._id.toString(),
    name: store.name,
    slug: store.slug,
    email: store.email,
    address: store.address,
    number: store.number,
    whatsapp: store.whatsapp,
    logo: store.logo,
  }

  // Prepare membership data
  const membershipData = {
    role: membership.role,
  }

  return (
    <DashboardLayoutClient slug={slug} user={userData} store={storeData} membership={membershipData} notifications={notifications}>
      {children}
    </DashboardLayoutClient>
  )
}
