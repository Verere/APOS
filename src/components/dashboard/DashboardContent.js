'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  TrendingUp,
  ShoppingCart,
  Users,
  Activity,
  DollarSign,
  ArrowUpRight,
  ArrowDownRight,
  ArrowDownCircle,
  Wallet,
  Truck,
  Tag,
  Package,
  CreditCard,
  XCircle,
  Receipt,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { currencyFormat } from '@/utils/currency'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'

const activityIcons = {
  sale: { Icon: ShoppingCart, color: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
  cancelled: { Icon: XCircle, color: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' },
  expense: { Icon: Receipt, color: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  inventory: { Icon: Package, color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  'credit-payment': { Icon: CreditCard, color: 'bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300' },
  wallet: { Icon: Wallet, color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300' },
}

const DashboardContent = ({ stats, recentOrders, recentActivity, salesData, selectedMonth, selectedMonthLabel, filterMode, selectedDate, selectedPeriodLabel, deliveryEnabled = false, serviceChargeEnabled = false, discountEnabled = false }) => {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const netProfit = (stats?.totalProfit || 0) - (stats?.totalExpenses || 0);

  const updateDateFilter = (key, value) => {
    const params = new URLSearchParams(searchParams?.toString() || '')

    params.delete('date')
    params.delete('month')
    if (value) params.set(key, value)

    const query = params.toString()
    router.push(query ? `${pathname}?${query}` : pathname)
  }

  const handleFilterModeChange = (event) => {
    if (event.target.value === 'month') {
      updateDateFilter('month', selectedMonth)
    } else {
      updateDateFilter('date', selectedDate)
    }
  }

  const kpiCards = [
    {
      title: 'Total Revenue',
      value: currencyFormat(stats?.totalRevenue || 0),
      subtitle: `${stats?.totalOrders || 0} orders`,
      change: '+12.5%',
      isPositive: true,
      icon: DollarSign,
      color: 'bg-blue-500',
    },
    ...(deliveryEnabled ? [{
      title: 'Delivery Fees',
      value: currencyFormat(stats?.totalDelivery || 0),
      subtitle: 'Tracked separately from product revenue',
      change: null,
      isPositive: true,
      icon: Truck,
      color: 'bg-cyan-600',
    }] : []),
    ...(serviceChargeEnabled ? [{
      title: 'Service Charges',
      value: currencyFormat(stats?.totalServiceCharge || 0),
      subtitle: 'Tracked separately from product revenue',
      change: null,
      isPositive: true,
      icon: DollarSign,
      color: 'bg-violet-600',
    }] : []),
    ...(discountEnabled || Number(stats?.totalDiscount || 0) > 0 ? [{
      title: 'Discounts',
      value: currencyFormat(stats?.totalDiscount || 0),
      subtitle: 'Discounts applied to sales',
      change: null,
      isPositive: true,
      icon: Tag,
      color: 'bg-emerald-600',
    }] : []),
  
    {
      title: 'Total Profit',
      value: currencyFormat(stats?.totalProfit || 0),
      change: '+15.3%',
      isPositive: true,
      icon: TrendingUp,
      color: 'bg-emerald-500',
    },
    {
      title: 'Total Expenses',
      value: currencyFormat(stats?.totalExpenses || 0),
      change: '+5.2%',
      isPositive: false,
      icon: ArrowDownCircle,
      color: 'bg-amber-500',
    },
      {
      title: 'Net Profit',
      value: currencyFormat(netProfit),
      change: '+12.1%',
      isPositive: netProfit >= 0,
      icon: TrendingUp,
      color: 'bg-emerald-700',
    },
   
    {
      title: 'Growth Rate',
      value: '23.5%',
      change: '-2.4%',
      isPositive: false,
      icon: Activity,
      color: 'bg-orange-500',
    },
     {
      title: 'Total Users',
      value: stats?.totalUsers || 0,
      change: '+5.1%',
      isPositive: true,
      icon: Users,
      color: 'bg-purple-500',
    },
    {
      title: 'Wallet Balance',
      value: currencyFormat(stats?.totalWalletBalance || 0),
      subtitle: 'Total across all customers',
      change: null,
      isPositive: true,
      icon: Wallet,
      color: 'bg-teal-500',
    },
  ].filter(card => card.title !== 'Total Orders');

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl shadow-lg p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white mb-2">
              Dashboard Overview
            </h1>
            <p className="text-blue-100 text-sm sm:text-base">
              Viewing stats for {selectedPeriodLabel || 'today'}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-white bg-white/15 backdrop-blur-sm rounded-lg px-3 py-2 w-fit border border-white/30">
              <span className="text-sm font-semibold">Filter by</span>
              <select
                value={filterMode || 'date'}
                onChange={handleFilterModeChange}
                className="bg-transparent text-sm font-medium text-white focus:outline-none [color-scheme:dark]"
                aria-label="Choose dashboard date filter"
              >
                <option value="date" className="text-gray-900">Date</option>
                <option value="month" className="text-gray-900">Month</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-white bg-white/15 backdrop-blur-sm rounded-lg px-3 py-2 w-fit border border-white/30">
              <span className="text-sm font-semibold">{filterMode === 'month' ? 'Month' : 'Date'}</span>
              <input
                type={filterMode === 'month' ? 'month' : 'date'}
                value={filterMode === 'month' ? selectedMonth || '' : selectedDate || ''}
                onChange={(event) => updateDateFilter(filterMode === 'month' ? 'month' : 'date', event.target.value)}
                className="bg-transparent text-sm font-medium text-white focus:outline-none [color-scheme:dark]"
                aria-label={`Filter dashboard stats by ${filterMode === 'month' ? 'month' : 'date'}`}
              />
            </label>
            <div className="flex items-center gap-2 text-white bg-white/20 backdrop-blur-sm rounded-lg px-4 py-2 w-fit">
              <Activity size={20} />
              <span className="font-semibold text-sm sm:text-base">Live Updates</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 sm:gap-4 lg:grid-cols-3 lg:gap-6 xl:grid-cols-5">
        {kpiCards.map((kpi, index) => {
          const Icon = kpi.icon
          return (
            <Card 
              key={index} 
              className="min-w-0 overflow-hidden border border-gray-200 bg-gradient-to-br from-white to-gray-50 shadow-lg transition-all duration-300 hover:scale-105 hover:shadow-2xl dark:border-slate-700 dark:from-slate-800 dark:to-slate-900"
            >
              <CardContent className="p-4 sm:p-5 lg:p-6">
                <div className="flex flex-col space-y-3">
                  {/* Icon and Change Indicator Row */}
                  <div className="flex items-center justify-between">
                    <div
                      className={`${kpi.color} p-2.5 sm:p-3 rounded-xl shadow-lg flex items-center justify-center transform hover:rotate-12 transition-transform`}
                    >
                      <Icon className="text-white" size={20} />
                    </div>
                    <div className="flex items-center gap-1">
                      {kpi.change !== null && (kpi.isPositive ? (
                        <div className="bg-green-100 p-1.5 rounded-full shadow-sm">
                          <ArrowUpRight className="text-green-600" size={16} />
                        </div>
                      ) : (
                        <div className="bg-red-100 p-1.5 rounded-full shadow-sm">
                          <ArrowDownRight className="text-red-600" size={16} />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Title */}
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      {kpi.title}
                    </p>
                  </div>

                  {/* Value */}
                  <div>
                    <h3 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-gray-900 dark:text-white break-words">
                      {kpi.value}
                    </h3>
                    {kpi.subtitle && (
                      <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-300 mt-1 font-medium">
                        {kpi.subtitle}
                      </p>
                    )}
                  </div>

                  {/* Change Indicator */}
                  {kpi.change !== null && (
                    <div className="flex flex-wrap items-center gap-2 border-t-2 border-gray-100 pt-2 dark:border-slate-700">
                      <span
                        className={`text-xs sm:text-sm font-bold px-2 py-1 rounded-full ${
                          kpi.isPositive 
                            ? 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300'
                            : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                        }`}
                      >
                        {kpi.change}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-300 font-medium">
                        vs last month
                      </span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Charts Section */}
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-2">
        {/* Sales Chart */}
        <Card className="min-w-0 border-0 bg-gradient-to-br from-white to-blue-50 text-slate-700 shadow-lg transition-shadow hover:shadow-2xl dark:from-slate-900 dark:to-slate-800 dark:text-slate-200">
          <CardHeader className="border-b border-blue-100 bg-gradient-to-r from-blue-50 to-purple-50 dark:border-slate-700 dark:from-slate-800 dark:to-slate-800">
            <CardTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold text-gray-800 dark:text-slate-100">
              <TrendingUp className="text-blue-600 dark:text-blue-400" size={24} />
              {filterMode === 'month' ? `Daily Sales - ${selectedMonthLabel || 'Current Month'}` : `Sales - ${selectedPeriodLabel || 'Today'}`}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {salesData && salesData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={salesData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" opacity={0.2} />
                  <XAxis 
                    dataKey="date" 
                    stroke="currentColor"
                    tick={{ fontSize: 12, fill: 'currentColor' }}
                    angle={-45}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis 
                    stroke="currentColor"
                    tick={{ fontSize: 12, fill: 'currentColor' }}
                    tickFormatter={(value) => `₦${(value / 1000).toFixed(0)}k`}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'var(--popover)',
                      color: 'var(--popover-foreground)',
                      border: '1px solid var(--border)',
                      borderRadius: '8px',
                      padding: '10px'
                    }}
                    labelStyle={{ color: 'var(--popover-foreground)' }}
                    itemStyle={{ color: 'var(--popover-foreground)' }}
                    formatter={(value, name) => {
                      if (name === 'revenue') return [currencyFormat(value), 'Revenue']
                      return [value, 'Orders']
                    }}
                  />
                  <Legend 
                    wrapperStyle={{ paddingTop: '20px' }}
                    formatter={(value) => value === 'revenue' ? 'Revenue' : 'Orders'}
                  />
                  <Bar 
                    dataKey="revenue" 
                    fill="url(#colorRevenue)" 
                    radius={[8, 8, 0, 0]}
                  />
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.9}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0.7}/>
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-64 sm:h-72 lg:h-80 flex flex-col items-center justify-center bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl border-2 border-dashed border-blue-200 dark:from-slate-800 dark:to-slate-900 dark:border-slate-700">
                <div className="bg-blue-100 p-4 rounded-full mb-3 dark:bg-blue-950">
                  <TrendingUp className="text-blue-600 dark:text-blue-400" size={32} />
                </div>
                <p className="text-gray-600 font-semibold text-sm sm:text-base dark:text-slate-200">No sales data</p>
                <p className="text-gray-400 text-xs sm:text-sm mt-1 dark:text-slate-400">Sales will appear here</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity Chart */}
        <Card className="min-w-0 border-0 bg-gradient-to-br from-white to-green-50 text-slate-700 shadow-lg transition-shadow hover:shadow-2xl dark:from-slate-900 dark:to-slate-800 dark:text-slate-200">
          <CardHeader className="border-b border-green-100 bg-gradient-to-r from-green-50 to-emerald-50 dark:border-slate-700 dark:from-slate-800 dark:to-slate-800">
            <CardTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold text-gray-800 dark:text-slate-100">
              <Activity className="text-green-600 dark:text-green-400" size={24} />
              Recent Activity
            </CardTitle>
          </CardHeader>
          <CardContent className="p-4 sm:p-6">
            {recentActivity?.length > 0 ? (
              <ol className="max-h-80 space-y-3 overflow-y-auto pr-1">
                {recentActivity.map((item) => {
                  const { Icon, color } = activityIcons[item.type] || activityIcons.sale
                  const occurredAt = new Date(item.occurredAt)

                  return (
                    <li key={item.id} className="flex gap-3 rounded-lg border border-gray-200 bg-white/70 p-3 dark:border-slate-700 dark:bg-slate-800/70">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${color}`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                          <p className="font-semibold text-gray-900 dark:text-slate-100">{item.title}</p>
                          <time className="text-xs text-gray-500 dark:text-slate-400" dateTime={item.occurredAt}>
                            {occurredAt.toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </time>
                        </div>
                        <p className="mt-1 break-words text-sm text-gray-600 dark:text-slate-300">{item.description}</p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                          {item.actor ? <span className="text-gray-500 dark:text-slate-400">By {item.actor}</span> : <span />}
                          {Number.isFinite(Number(item.amount)) && item.amount !== null && item.amount !== undefined && (
                            <span className="font-semibold text-gray-800 dark:text-slate-200">{currencyFormat(item.amount)}</span>
                          )}
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ol>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 dark:border-slate-700 dark:from-slate-800 dark:to-slate-900">
                <Activity className="mb-3 text-green-600 dark:text-green-400" size={32} />
                <p className="text-sm font-semibold text-gray-600 dark:text-slate-200">No activity for this period</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders Table */}
      <Card className="min-w-0 border-0 bg-white shadow-lg transition-shadow hover:shadow-2xl dark:bg-slate-900">
        <CardHeader className="border-b border-gray-200 bg-gradient-to-r from-gray-50 to-blue-50 dark:border-slate-700 dark:from-slate-800 dark:to-slate-800">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl font-bold text-gray-800 dark:text-slate-100">
            <ShoppingCart className="text-blue-600 dark:text-blue-400" size={24} />
            Recent Orders
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {/* Desktop Table View */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full">
              <thead>
                <tr className="bg-gradient-to-r from-gray-50 to-gray-100 border-b-2 border-gray-200 dark:from-slate-800 dark:to-slate-800 dark:border-slate-700">
                  <th className="text-left py-4 px-4 sm:px-6 font-bold text-xs sm:text-sm text-gray-700 uppercase tracking-wider dark:text-slate-200">
                    Order ID
                  </th>
                  <th className="text-left py-4 px-4 sm:px-6 font-bold text-xs sm:text-sm text-gray-700 uppercase tracking-wider dark:text-slate-200">
                    Customer
                  </th>
                  <th className="text-left py-4 px-4 sm:px-6 font-bold text-xs sm:text-sm text-gray-700 uppercase tracking-wider dark:text-slate-200">
                    Date
                  </th>
                  <th className="text-left py-4 px-4 sm:px-6 font-bold text-xs sm:text-sm text-gray-700 uppercase tracking-wider dark:text-slate-200">
                    Amount
                  </th>
                  <th className="text-left py-4 px-4 sm:px-6 font-bold text-xs sm:text-sm text-gray-700 uppercase tracking-wider dark:text-slate-200">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentOrders?.length > 0 ? (
                  recentOrders.slice(0, 5).map((order, index) => (
                    <tr key={index} className="border-b border-gray-200 hover:bg-blue-50 transition-colors dark:border-slate-700 dark:hover:bg-slate-800">
                      <td className="py-4 px-4 sm:px-6 text-sm font-semibold text-blue-600 dark:text-blue-400">#{order.id.slice(0, 8)}</td>
                      <td className="py-4 px-4 sm:px-6 text-sm font-medium text-gray-900 dark:text-slate-100">{order.customer}</td>
                      <td className="py-4 px-4 sm:px-6 text-sm text-gray-600 dark:text-slate-300">{order.date}</td>
                      <td className="py-4 px-4 sm:px-6 text-sm font-bold text-gray-900 dark:text-slate-100">
                        {currencyFormat(order.amount)}
                      </td>
                      <td className="py-4 px-4 sm:px-6">
                        <span
                          className={`px-3 py-1.5 rounded-full text-xs font-bold shadow-sm ${
                            order.status === 'completed'
                              ? 'bg-green-100 text-green-700 border border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800'
                              : order.status === 'pending'
                              ? 'bg-yellow-100 text-yellow-700 border border-yellow-200 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800'
                              : 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
                          }`}
                        >
                          {order.status}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 text-center text-gray-500 dark:text-slate-300"
                    >
                      <ShoppingCart className="mx-auto mb-3 text-gray-300 dark:text-slate-600" size={48} />
                      <p className="font-semibold">No recent orders</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Mobile Card View */}
          <div className="divide-y divide-gray-200 dark:divide-slate-700 lg:hidden">
            {recentOrders?.length > 0 ? (
              recentOrders.slice(0, 5).map((order, index) => (
                <div key={index} className="min-w-0 p-4 transition-colors hover:bg-blue-50 dark:hover:bg-slate-800">
                  <div className="mb-3 flex min-w-0 items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-blue-600 mb-1 dark:text-blue-400">#{order.id.slice(0, 8)}</p>
                      <p className="break-words font-semibold text-gray-900 dark:text-slate-100">{order.customer}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                        order.status === 'completed'
                          ? 'bg-green-100 text-green-700 border border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800'
                          : order.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-700 border border-yellow-200 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800'
                          : 'bg-red-100 text-red-700 border border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
                      }`}
                    >
                      {order.status}
                    </span>
                  </div>
                  <div className="flex min-w-0 items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 break-words text-gray-600 dark:text-slate-300">{order.date}</span>
                    <span className="break-words text-right font-bold text-gray-900 dark:text-slate-100">{currencyFormat(order.amount)}</span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-gray-500 dark:text-slate-300">
                <ShoppingCart className="mx-auto mb-3 text-gray-300 dark:text-slate-600" size={48} />
                <p className="font-semibold">No recent orders</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default DashboardContent