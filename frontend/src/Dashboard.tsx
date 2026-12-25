import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownRight,
  ChartNoAxesCombined,
  CreditCard,
  Plus,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "./api";
import { useAuth } from "./context/AuthContext";
import { useData } from "./context/DataContext";
import type {
  AnalyticsSummary,
  AnalyticsTrends,
  Budget,
  Transaction,
} from "./types";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getErrorMessage,
  getMonthName,
  getShortMonthName,
} from "./utils/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { dataVersion, getCategoryName } = useData();

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [trends, setTrends] = useState<AnalyticsTrends | null>(null);
  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>(
    []
  );
  const [monthExpenses, setMonthExpenses] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const monthStr = String(currentMonth).padStart(2, "0");
      const lastDay = new Date(currentYear, currentMonth, 0).getDate();

      // 5 lightweight parallel requests (down from 13!)
      const [
        summaryRes,
        trendsRes,
        recentRes,
        budgetRes,
        monthExpenseRes,
      ] = await Promise.all([
        api.get<AnalyticsSummary>("/analytics/summary", {
          params: { month: currentMonth, year: currentYear },
        }),
        api.get<AnalyticsTrends>("/analytics/trends", {
          params: { months: 6 },
        }),
        api.get<Transaction[]>("/transactions/", { params: { limit: 6 } }),
        api.get<Budget[]>("/budgets/", {
          params: { month: currentMonth, year: currentYear },
        }),
        api.get<Transaction[]>("/transactions/", {
          params: {
            transaction_type: "expense",
            start_date: `${currentYear}-${monthStr}-01`,
            end_date: `${currentYear}-${monthStr}-${lastDay}`,
          },
        }),
      ]);

      setSummary(summaryRes.data);
      setTrends(trendsRes.data);
      setRecentTransactions(recentRes.data);
      setBudgets(budgetRes.data);
      setMonthExpenses(monthExpenseRes.data);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to load dashboard data. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [currentMonth, currentYear]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, dataVersion]);

  const chartData = useMemo(
    () =>
      trends?.months.map((pt) => ({
        month: getShortMonthName(pt.month, pt.year),
        income: pt.income_paise / 100,
        expenses: pt.expenses_paise / 100,
      })) || [],
    [trends]
  );

  const hasChartActivity = chartData.some(
    (item) => item.income > 0 || item.expenses > 0
  );

  const income = summary?.total_income_paise ?? 0;
  const expenses = summary?.total_expenses_paise ?? 0;
  const balance = summary?.balance_paise ?? 0;
  const savingsRate = summary?.savings_rate ?? 0;

  const monthlyBudget = useMemo(
    () => budgets.reduce((sum, b) => sum + b.amount_paise, 0),
    [budgets]
  );

  const monthlySpent = useMemo(() => {
    const budgetedCategoryIds = new Set(budgets.map((b) => b.category_id));
    return monthExpenses
      .filter((tx) => budgetedCategoryIds.has(tx.category_id))
      .reduce((sum, tx) => sum + tx.amount_paise, 0);
  }, [budgets, monthExpenses]);

  const rawBudgetPct =
    monthlyBudget > 0 ? (monthlySpent / monthlyBudget) * 100 : 0;
  const clampedBudgetPct = Math.min(100, rawBudgetPct);
  const remainingBudget = monthlyBudget - monthlySpent;
  const isOverBudget = monthlyBudget > 0 && monthlySpent > monthlyBudget;

  // Real SVG circular progress ring geometry
  const ringRadius = 72;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - clampedBudgetPct / 100);

  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* GREETING BANNER */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Welcome back, {firstName}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Snapshot for {getMonthName(currentMonth, currentYear)} {currentYear}
          </p>
        </div>

        <button
          type="button"
          onClick={loadDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={loadDashboard}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-3.5 w-24 rounded bg-slate-200" />
                <div className="mt-6 h-7 w-32 rounded bg-slate-200" />
                <div className="mt-3 h-3 w-20 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white xl:col-span-2" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      ) : !summary ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Wallet className="mx-auto text-slate-300" size={40} />
          <h3 className="mt-4 font-bold text-slate-900">
            Dashboard data unavailable
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            We couldn't load your summary right now.
          </p>
          <button
            type="button"
            onClick={loadDashboard}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      ) : (
        <>
          {/* KPI CARDS */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Monthly Balance"
              value={formatCurrency(balance)}
              hint="Income minus expenses"
              icon={Wallet}
              tone={balance >= 0 ? "blue" : "rose"}
            />
            <StatCard
              title="Total Income"
              value={formatCurrency(income)}
              hint="This month"
              icon={ArrowDownRight}
              tone="emerald"
            />
            <StatCard
              title="Total Expenses"
              value={formatCurrency(expenses)}
              hint="This month"
              icon={ArrowUpRight}
              tone="rose"
            />
            <StatCard
              title="Savings Rate"
              value={`${savingsRate.toFixed(1)}%`}
              hint={
                income > 0
                  ? savingsRate >= 20
                    ? "Strong savings pace"
                    : savingsRate > 0
                      ? "Positive cash flow"
                      : "Spending exceeds income"
                  : "No income recorded yet"
              }
              icon={ChartNoAxesCombined}
              tone={savingsRate > 0 ? "indigo" : "slate"}
            />
          </section>

          {/* TREND CHART & REAL SVG BUDGET RING */}
          <section className="grid gap-5 xl:grid-cols-3">
            <div className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6 xl:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">
                    Cash Flow Overview
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Income vs expenses over the last 6 months
                  </p>
                </div>
                {hasChartActivity && (
                  <div className="flex gap-4 text-xs font-medium text-slate-600">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                      Income
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                      Expenses
                    </span>
                  </div>
                )}
              </div>

              {hasChartActivity ? (
                <div className="mt-6 h-64 w-full sm:h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="incomeGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#10b981"
                            stopOpacity={0.22}
                          />
                          <stop
                            offset="95%"
                            stopColor="#10b981"
                            stopOpacity={0}
                          />
                        </linearGradient>
                        <linearGradient
                          id="expenseGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#f43f5e"
                            stopOpacity={0.18}
                          />
                          <stop
                            offset="95%"
                            stopColor="#f43f5e"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12 }}
                      />
                      <YAxis
                        width={60}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => formatCompactCurrency(val)}
                        tick={{ fill: "#64748b", fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                          boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.1)",
                        }}
                        formatter={(value) =>
                          formatCurrency(Math.round(Number(value) * 100))
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#incomeGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="expenses"
                        name="Expenses"
                        stroke="#f43f5e"
                        strokeWidth={2.5}
                        fill="url(#expenseGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="flex h-64 flex-col items-center justify-center text-center sm:h-72">
                  <ChartNoAxesCombined size={38} className="text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No financial activity yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Add transactions to unlock your 6-month trend chart.
                  </p>
                </div>
              )}
            </div>

            {/* MONTHLY BUDGET RING */}
            <div className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-bold text-slate-900">Monthly Budget</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Combined spend across {budgets.length} budget
                    {budgets.length === 1 ? "" : "s"}
                  </p>
                </div>
                {monthlyBudget > 0 && (
                  <NavLink
                    to="/budgets"
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Manage
                  </NavLink>
                )}
              </div>

              {monthlyBudget > 0 ? (
                <>
                  <div className="my-6 flex flex-1 items-center justify-center">
                    <div className="relative h-44 w-44">
                      <svg
                        className="h-full w-full -rotate-90"
                        viewBox="0 0 180 180"
                        aria-hidden="true"
                      >
                        <circle
                          cx="90"
                          cy="90"
                          r={ringRadius}
                          fill="none"
                          stroke="#f1f5f9"
                          strokeWidth="14"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r={ringRadius}
                          fill="none"
                          stroke={
                            isOverBudget
                              ? "#e11d48"
                              : rawBudgetPct >= 80
                                ? "#f59e0b"
                                : "#2563eb"
                          }
                          strokeWidth="14"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringOffset}
                          className="transition-all duration-700 ease-out"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="tabular-nums text-3xl font-extrabold text-slate-900">
                          {Math.round(rawBudgetPct)}%
                        </span>
                        <span className="mt-0.5 text-xs font-medium text-slate-400">
                          Budget used
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 pt-4 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Spent</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(monthlySpent)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">
                        {isOverBudget ? "Over budget" : "Remaining"}
                      </span>
                      <span
                        className={`tabular-nums font-semibold ${
                          isOverBudget ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {formatCurrency(Math.abs(remainingBudget))}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-400">
                      <span>Total limit</span>
                      <span className="tabular-nums">
                        {formatCurrency(monthlyBudget)}
                      </span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <Wallet size={24} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    No budgets set yet
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Set spending limits for {getMonthName(currentMonth)}.
                  </p>
                  <NavLink
                    to="/budgets"
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Plus size={14} />
                    Create Budget
                  </NavLink>
                </div>
              )}
            </div>
          </section>

          {/* RECENT TRANSACTIONS */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h3 className="font-bold text-slate-900">
                  Recent Transactions
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Your latest recorded activity
                </p>
              </div>
              <NavLink
                to="/transactions"
                className="text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                View all →
              </NavLink>
            </div>

            {recentTransactions.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <ArrowLeftRight size={36} className="mx-auto text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No transactions yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Click "Add Transaction" in the top right to record your first
                  entry.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentTransactions.map((tx) => {
                  const isIncome = tx.transaction_type === "income";
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-slate-50/70 sm:px-6"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            isIncome
                              ? "bg-emerald-50 text-emerald-600"
                              : "bg-rose-50 text-rose-600"
                          }`}
                        >
                          {isIncome ? (
                            <ArrowDownRight size={18} />
                          ) : (
                            <CreditCard size={18} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {tx.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {tx.category?.name ||
                              getCategoryName(tx.category_id)}{" "}
                            · {formatDate(tx.transaction_date)}
                          </p>
                        </div>
                      </div>

                      <p
                        className={`tabular-nums shrink-0 text-sm font-bold ${
                          isIncome ? "text-emerald-600" : "text-slate-900"
                        }`}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(tx.amount_paise)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

const toneStyles: Record<
  string,
  { iconBg: string; iconText: string; valueText: string }
> = {
  blue: {
    iconBg: "bg-blue-50",
    iconText: "text-blue-600",
    valueText: "text-slate-900",
  },
  emerald: {
    iconBg: "bg-emerald-50",
    iconText: "text-emerald-600",
    valueText: "text-emerald-600",
  },
  rose: {
    iconBg: "bg-rose-50",
    iconText: "text-rose-600",
    valueText: "text-rose-600",
  },
  indigo: {
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-600",
    valueText: "text-indigo-600",
  },
  slate: {
    iconBg: "bg-slate-100",
    iconText: "text-slate-500",
    valueText: "text-slate-700",
  },
};

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "blue",
}: {
  title: string;
  value: string;
  hint: string;
  icon: React.ElementType;
  tone?: keyof typeof toneStyles;
}) {
  const style = toneStyles[tone] || toneStyles.blue;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300/80">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <div className={`rounded-xl p-2 ${style.iconBg} ${style.iconText}`}>
          <Icon size={17} />
        </div>
      </div>

      <h3
        className={`tabular-nums mt-4 text-2xl font-extrabold tracking-tight ${style.valueText}`}
      >
        {value}
      </h3>
      <p className="mt-1.5 text-xs text-slate-400">{hint}</p>
    </div>
  );
}
