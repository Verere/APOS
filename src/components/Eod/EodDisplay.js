"use client";

import {
  Calendar,
  TrendingUp,
  DollarSign,
  CreditCard,
  Smartphone,
  Receipt,
  Printer,
  Wallet,
  AlertTriangle,
  Archive,
  Box,
  BriefcaseBusiness,
  ArrowDownCircle,
  CheckCircle,
  Truck,
  Tag,
} from "lucide-react";
import { currencyFormat } from "@/utils/currency";
import { useRef } from "react";
import { useReactToPrint } from "react-to-print";

const safeNumber = (value) => Number(value || 0);

export default function EodDisplay({ eodData, slug, deliveryEnabled = false, serviceChargeEnabled = false, discountEnabled = false }) {
  const printRef = useRef(null);
  const summary = eodData?.businessSummary || eodData || {};
  const settlement = eodData?.settlement || {};
  const expensesSummary = eodData?.expensesSummary || { totalExpenses: safeNumber(eodData?.totalExpenses), expenseCount: 0, breakdown: [] };
  const inventorySummary = eodData?.inventorySummary || { openingStockValue: 0, purchasesStockReceived: 0, stockSoldOrCogs: 0, stockReturns: 0, stockAdjustments: 0, closingStockValue: 0, alerts: [] };
  const debtors = eodData?.debtors || { creditSalesToday: 0, debtPaymentsReceivedToday: 0, netDebtChange: 0, totalOutstandingDebt: 0, numberOfDebtors: 0, overdueDebtAmount: 0, debtorsRequiringAttention: [] };
  const wallet = eodData?.wallet || { summary: { salesUsingWallet: 0, topUpsReceived: 0, refundsIssued: 0, openingDepositBalance: 0 }, activity: [] };
  const attentionRequired = eodData?.attentionRequired || [];
  const statusLabel = eodData?.status || "✅ EOD Balanced";
  const totalDiscount = summary.totalDiscount ?? eodData?.totalDiscount ?? 0;
  const showDiscount = discountEnabled || totalDiscount > 0;

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `EOD-Report-${eodData?.date || 'today'}`
  });

  const metricCards = [
    { label: "Revenue", value: summary.revenue ?? eodData?.totalRevenue ?? 0, tone: "green", icon: TrendingUp },
    ...(deliveryEnabled ? [{ label: "Delivery Fees", value: summary.totalDelivery ?? eodData?.totalDelivery ?? 0, tone: "cyan", icon: Truck }] : []),
    ...(serviceChargeEnabled ? [{ label: "Service Charges", value: summary.totalServiceCharge ?? eodData?.totalServiceCharge ?? 0, tone: "violet", icon: DollarSign }] : []),
    ...(showDiscount ? [{ label: "Discounts", value: totalDiscount, tone: "amber", icon: Tag }] : []),
    { label: "Gross Profit", value: summary.grossProfit ?? eodData?.totalProfit ?? 0, tone: "indigo", icon: TrendingUp },
    { label: "Net Profit", value: summary.netProfit ?? 0, tone: "emerald", icon: CheckCircle },
    { label: "Money Received", value: settlement?.moneyReceivedToday?.amount ?? eodData?.totalPayment ?? 0, tone: "cyan", icon: DollarSign },
    { label: "Expenses", value: expensesSummary.totalExpenses ?? eodData?.totalExpenses ?? 0, tone: "amber", icon: ArrowDownCircle },
    { label: "Outstanding Debt", value: debtors.totalOutstandingDebt ?? 0, tone: "red", icon: BriefcaseBusiness },
  ];

  const sectionCardClasses = "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6";
  const summaryCardClasses = "min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-900";
  const summarySurfaceCardClasses = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900";
  const summaryLabelClasses = "break-words text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300";
  const summaryValueClasses = "mt-2 break-words text-lg font-bold leading-tight tabular-nums text-slate-900 dark:text-white [overflow-wrap:anywhere]";

  const paymentRows = [
    { label: 'Cash', amount: settlement?.cash?.amount ?? eodData?.totalCash ?? 0, count: settlement?.cash?.count ?? 0 },
    { label: 'POS/Card', amount: settlement?.pos?.amount ?? eodData?.totalPos ?? 0, count: settlement?.pos?.count ?? 0 },
    { label: 'Bank Transfer', amount: settlement?.transfer?.amount ?? eodData?.totalTransfer ?? 0, count: settlement?.transfer?.count ?? 0 },
    { label: 'Wallet', amount: settlement?.wallet?.amount ?? 0, count: settlement?.wallet?.count ?? 0 },
    { label: 'Other', amount: settlement?.other?.amount ?? eodData?.totalOther ?? 0, count: settlement?.other?.count ?? 0 },
  ];

  return (
    <div className="min-h-screen w-full min-w-0 bg-gray-50 py-4 sm:py-8">
      <div className="mx-auto w-full max-w-7xl min-w-0 px-3 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl shadow-xl p-4 sm:p-6 md:p-8 mb-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="bg-white/20 p-3 rounded-xl">
                <Calendar className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">EOD</h1>
                <p className="text-blue-100">{eodData?.date || 'Business Date'}</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${attentionRequired.length ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200'}`}>
                {statusLabel}
              </span>
              <button
                onClick={handlePrint}
                className="flex items-center justify-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-blue-600 shadow-md hover:bg-blue-50 dark:bg-slate-800 dark:text-blue-300 dark:hover:bg-slate-700"
              >
                <Printer className="w-4 h-4" />
                Print / Export
              </button>
            </div>
          </div>
        </div>

        <div ref={printRef} className="space-y-8">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {metricCards.map((card) => {
              const Icon = card.icon;
              const toneClasses = {
                green: 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/40',
                indigo: 'border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/40',
                emerald: 'border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/40',
                cyan: 'border-cyan-200 bg-cyan-50 dark:border-cyan-800 dark:bg-cyan-950/40',
                violet: 'border-violet-200 bg-violet-50 dark:border-violet-800 dark:bg-violet-950/40',
                amber: 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40',
                amber: 'border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/40',
                red: 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/40'
              }[card.tone] || 'border-slate-200 bg-white';

              return (
                <div key={card.label} className={`min-w-0 rounded-xl border p-4 shadow-sm ${toneClasses}`}>
                  <div className="mb-3 flex min-w-0 items-center gap-3">
                    <div className="shrink-0 rounded-lg bg-white p-2 shadow-sm dark:bg-slate-700">
                      <Icon className="h-5 w-5 text-slate-700 dark:text-slate-100" />
                    </div>
                    <h3 className="min-w-0 break-words text-sm font-semibold text-slate-700 dark:text-slate-200">{card.label}</h3>
                  </div>
                  <p className="break-words text-lg font-bold leading-tight tabular-nums text-slate-900 dark:text-white [overflow-wrap:anywhere] sm:text-xl 2xl:text-2xl">{currencyFormat(card.value)}</p>
                </div>
              );
            })}
          </div>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              <h2 className="text-xl font-bold text-slate-900">Business Performance</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
                ['Revenue', summary.revenue ?? eodData?.totalRevenue ?? 0],
                ...(deliveryEnabled ? [['Delivery Fees', summary.totalDelivery ?? eodData?.totalDelivery ?? 0]] : []),
                ...(serviceChargeEnabled ? [['Service Charges', summary.totalServiceCharge ?? eodData?.totalServiceCharge ?? 0]] : []),
                ...(showDiscount ? [['Discounts', totalDiscount]] : []),
                ['Complementary', summary.complementary ?? 0],
                ['Returns / Refunds', summary.returnsRefunds ?? 0],
                ['Net Sales', summary.netSales ?? 0],
                ['COGS', summary.cogs ?? 0],
                ['Gross Profit', summary.grossProfit ?? 0],
                ['Gross Margin %', summary.grossMarginPercent ?? 0],
                ['Operating Expenses', summary.operatingExpenses ?? expensesSummary.totalExpenses ?? 0],
                ['Net Profit', summary.netProfit ?? 0],
                ['Transactions', summary.totalTransactions ?? 0],
                ['Avg Transaction Value', summary.averageTransactionValue ?? 0],
              ].map(([label, value]) => (
                <div key={label} className={summaryCardClasses}>
                  <div className={summaryLabelClasses}>{label}</div>
                  <div className={summaryValueClasses}>
                    {label.includes('%') ? `${Number(value).toFixed(1)}%` : (label === 'Transactions' || label === 'Avg Transaction Value' ? `${Number(value).toFixed(0)}` : currencyFormat(value))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-cyan-600" />
              <h2 className="text-xl font-bold text-slate-900">Settlement / Money Received</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {paymentRows.map((item) => (
                <div key={item.label} className={summaryCardClasses}>
                  <div className="break-words text-sm font-semibold text-slate-600 dark:text-slate-300">{item.label}</div>
                  <div className={`${summaryValueClasses} text-xl sm:text-2xl`}>{currencyFormat(item.amount)}</div>
                  <div className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">{item.count} transactions</div>
                </div>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {[
                ['Sales settled today', settlement?.salesSettledToday?.amount ?? 0],
                ['Money actually received today', settlement?.moneyReceivedToday?.amount ?? 0],
                ['Debt collected today', settlement?.debtCollectedToday?.amount ?? 0],
                ['Customer deposits received today', settlement?.customerDepositsReceivedToday?.amount ?? 0],
                ['Wallet top-ups/funding', settlement?.walletTopUpsFunding?.amount ?? 0],
              ].map(([label, value]) => (
                <div key={label} className={summarySurfaceCardClasses}>
                  <div className={summaryLabelClasses}>{label}</div>
                  <div className={summaryValueClasses}>{currencyFormat(value)}</div>
                </div>
              ))}
            </div>
          </section>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <Box className="h-5 w-5 text-violet-600" />
              <h2 className="text-xl font-bold text-slate-900">Expenses</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={summaryCardClasses}>
                <div className={summaryLabelClasses}>Total expenses</div>
                <div className={`${summaryValueClasses} text-xl sm:text-2xl`}>{currencyFormat(expensesSummary.totalExpenses || 0)}</div>
              </div>
              <div className={summaryCardClasses}>
                <div className={summaryLabelClasses}>Expense count</div>
                <div className={`${summaryValueClasses} text-xl sm:text-2xl`}>{expensesSummary.expenseCount || 0}</div>
              </div>
              <div className={summaryCardClasses}>
                <div className={summaryLabelClasses}>Categories</div>
                <div className={`${summaryValueClasses} text-xl sm:text-2xl`}>{expensesSummary.breakdown?.length || 0}</div>
              </div>
            </div>
            <div className="mt-6 space-y-3">
              {(expensesSummary.breakdown || []).map((item) => (
                <div key={item.category} className="flex min-w-0 flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-700 dark:bg-slate-900 md:flex-row md:items-center md:justify-between">
                  <span className="min-w-0 break-words font-medium text-slate-700 dark:text-slate-200">{item.category}</span>
                  <span className="break-words font-bold leading-tight tabular-nums text-slate-900 dark:text-white [overflow-wrap:anywhere]">{currencyFormat(item.total)} ({item.count})</span>
                </div>
              ))}
            </div>
          </section>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <Archive className="h-5 w-5 text-violet-600" />
              <h2 className="text-xl font-bold text-slate-900">Inventory / Stock Summary</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {[
                ['Opening stock value', inventorySummary.openingStockValue || 0],
                ['Purchases / stock received', inventorySummary.purchasesStockReceived || 0],
                ['Stock sold / COGS', inventorySummary.stockSoldOrCogs || 0],
                ['Stock returns', inventorySummary.stockReturns || 0],
                ['Stock adjustments', inventorySummary.stockAdjustments || 0],
                ['Closing stock value', inventorySummary.closingStockValue || 0],
              ].map(([label, value]) => (
                <div key={label} className={summaryCardClasses}>
                  <div className={summaryLabelClasses}>{label}</div>
                  <div className={summaryValueClasses}>{currencyFormat(value)}</div>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">Alerts</div>
              <div className="mt-3 space-y-2">
                {(inventorySummary.alerts || []).length ? inventorySummary.alerts.map((alert, index) => (
                  <div key={`${alert.type}-${index}`} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    {alert.description}
                  </div>
                )) : <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">No inventory anomalies detected.</div>}
              </div>
            </div>
          </section>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <BriefcaseBusiness className="h-5 w-5 text-red-600" />
              <h2 className="text-xl font-bold text-slate-900">Debtors / Credit</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {[
                ['Credit sales today', debtors.creditSalesToday || 0],
                ['Debt payments received today', debtors.debtPaymentsReceivedToday || 0],
                ['Debt write-offs today', debtors.debtWriteOffsToday || 0],
                ['Net change in debt', debtors.netDebtChange || 0],
                ['Total outstanding debt', debtors.totalOutstandingDebt || 0],
                ['Number of debtors', debtors.numberOfDebtors || 0],
              ].map(([label, value]) => (
                <div key={label} className={summaryCardClasses}>
                  <div className={summaryLabelClasses}>{label}</div>
                  <div className={summaryValueClasses}>{label.includes('Number') ? value : currencyFormat(value)}</div>
                </div>
              ))}
            </div>
          </section>

          <section className={sectionCardClasses}>
            <div className="mb-4 flex items-center gap-3">
              <Wallet className="h-5 w-5 text-emerald-600" />
              <h2 className="text-xl font-bold text-slate-900">Customer Deposits / Wallet</h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {[
                ['Opening deposit balance', wallet.summary.openingDepositBalance || 0],
                ['Deposits received today', wallet.summary.depositsReceivedToday || 0],
                ['Deposits applied to sales', wallet.summary.depositsAppliedToSales || 0],
                ['Deposits refunded', wallet.summary.depositsRefunded || 0],
                ['Closing unused deposit balance', wallet.summary.closingUnusedDepositBalance || 0],
              ].map(([label, value]) => (
                <div key={label} className={summaryCardClasses}>
                  <div className={summaryLabelClasses}>{label}</div>
                  <div className={summaryValueClasses}>{currencyFormat(value)}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-red-200 bg-red-50 p-4 shadow-sm dark:border-red-800 dark:bg-red-950/40 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              <h2 className="text-xl font-bold text-red-900 dark:text-red-200">Attention Required</h2>
            </div>
            {attentionRequired.length ? (
              <div className="space-y-3">
                {attentionRequired.map((item, index) => (
                  <div key={`${item.type}-${index}`} className="min-w-0 rounded-xl border border-red-200 bg-white p-4 dark:border-red-800 dark:bg-slate-900">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex rounded-full bg-red-100 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-red-800 dark:bg-red-900/50 dark:text-red-200">{item.severity}</span>
                      <span className="break-words text-right text-xs text-slate-500 dark:text-slate-400">{item.action || 'Investigate'}</span>
                    </div>
                    <div className="mt-2 break-words text-sm text-slate-700 dark:text-slate-200">{item.description}</div>
                    {item.amount ? <div className="mt-2 break-words text-sm font-semibold leading-tight text-slate-900 dark:text-white [overflow-wrap:anywhere]">Amount: {currencyFormat(item.amount)}</div> : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">No material exceptions detected for this business date.</div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
