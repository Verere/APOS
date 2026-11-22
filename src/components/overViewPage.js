'use client'
import DashboardContent from '@/components/dashboard/DashboardContent'

const OverViewPage = ({ slug, user, stats, recentOrders, salesData, selectedMonth, selectedMonthLabel, filterMode, selectedDate, selectedPeriodLabel, deliveryEnabled, serviceChargeEnabled, discountEnabled }) => {
  return (
    <DashboardContent
      slug={slug}
      stats={stats}
      recentOrders={recentOrders}
      salesData={salesData}
      selectedMonth={selectedMonth}
      selectedMonthLabel={selectedMonthLabel}
      filterMode={filterMode}
      selectedDate={selectedDate}
      selectedPeriodLabel={selectedPeriodLabel}
      deliveryEnabled={deliveryEnabled}
      serviceChargeEnabled={serviceChargeEnabled}
      discountEnabled={discountEnabled}
    />
  )
}

export default OverViewPage