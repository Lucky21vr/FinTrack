
import { useCallback, useEffect, useState } from "react";
import { NavLink } from "react-router-dom";

import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Repeat,
  ChartNoAxesCombined,
  Settings,
  ArrowUpRight,
  ArrowDownRight,
  CreditCard,
  Menu,
  X,
  RefreshCw,
  Plus,
} from "lucide-react";

import DashboardActions from "./DashboardActions";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

import api from "./api";

interface Transaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: "income" | "expense";
  description?: string;
  transaction_date: string;
  category_id: number;
}

interface Category {
  id: number;
  name: string;
  category_type: "income" | "expense";
}

interface Budget {
  id: number;
  amount_paise: number;
  category_id: number;
  month: number;
  year: number;
}

interface AnalyticsSummary {
  period: {
    month: number;
    year: number;
  };
  total_income_paise: number;
  total_expenses_paise: number;
  balance_paise: number;
  category_breakdown: {
    category_id: number;
    category_name: string;
    total_paise: number;
  }[];
}

interface ChartItem {
  month: string;
  income: number;
  expenses: number;
}

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/" },
  { label: "Transactions", icon: ArrowLeftRight, to: "/transactions" },
  { label: "Budgets", icon: Wallet, to: "/budgets" },
  { label: "Recurring", icon: Repeat, to: "/recurring" },
  { label: "Analytics", icon: ChartNoAxesCombined, to: "/analytics" },
  { label: "Settings", icon: Settings, to: "/settings" },
];

const formatCurrency = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const formatDate = (date: string) =>
  new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

function Dashboard() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [chartData, setChartData] = useState<ChartItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const today = new Date();
      const currentMonth = today.getMonth() + 1;
      const currentYear = today.getFullYear();

      const [
        summaryResponse,
        transactionResponse,
        categoryResponse,
        budgetResponse,
      ] = await Promise.all([
        api.get("/analytics/summary", {
          params: { month: currentMonth, year: currentYear },
        }),
        api.get("/transactions/"),
        api.get("/categories/"),
        api.get("/budgets/", {
          params: { month: currentMonth, year: currentYear },
        }),
      ]);

      const currentSummary: AnalyticsSummary = summaryResponse.data;
      const transactionList: Transaction[] = transactionResponse.data;
      const categoryList: Category[] = categoryResponse.data;
      const budgetList: Budget[] = budgetResponse.data;

      const monthlyRequests = [];

      for (let i = 5; i >= 0; i--) {
        const date = new Date(currentYear, currentMonth - 1 - i, 1);

        monthlyRequests.push(
          api.get("/analytics/summary", {
            params: {
              month: date.getMonth() + 1,
              year: date.getFullYear(),
            },
          })
        );
      }

      const monthlyResponses = await Promise.all(monthlyRequests);

      const chart: ChartItem[] = monthlyResponses.map((response) => {
        const data: AnalyticsSummary = response.data;

        const monthDate = new Date(
          data.period.year,
          data.period.month - 1,
          1
        );

        return {
          month: monthDate.toLocaleDateString("en-IN", {
            month: "short",
          }),
          income: data.total_income_paise / 100,
          expenses: data.total_expenses_paise / 100,
        };
      });

      setSummary(currentSummary);

      setTransactions(
        [...transactionList].sort((a, b) =>
          b.transaction_date.localeCompare(a.transaction_date)
        )
      );

      setCategories(categoryList);
      setBudgets(budgetList);
      setChartData(chart);
    } catch (err: any) {
      console.error("Dashboard loading error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to load dashboard data. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();

    const handleTransactionUpdate = () => {
      loadDashboard();
    };

    window.addEventListener(
      "fintrack:transaction-updated",
      handleTransactionUpdate
    );

    return () => {
      window.removeEventListener(
        "fintrack:transaction-updated",
        handleTransactionUpdate
      );
    };
  }, [loadDashboard]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const income = summary?.total_income_paise ?? 0;
  const expenses = summary?.total_expenses_paise ?? 0;
  const balance = summary?.balance_paise ?? 0;

  const savingsRate =
    income > 0 ? ((income - expenses) / income) * 100 : 0;

  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const monthlyBudget = budgets.reduce(
    (total, budget) => total + budget.amount_paise,
    0
  );

  const monthlySpent = budgets.reduce((total, budget) => {
    const categorySpent = transactions
      .filter(
        (transaction) =>
          transaction.transaction_type === "expense" &&
          transaction.category_id === budget.category_id &&
          transaction.transaction_date.slice(0, 7) ===
            `${currentYear}-${String(currentMonth).padStart(2, "0")}`
      )
      .reduce((sum, transaction) => sum + transaction.amount_paise, 0);

    return total + categorySpent;
  }, 0);

  const budgetPercentage =
    monthlyBudget > 0
      ? Math.min(100, (monthlySpent / monthlyBudget) * 100)
      : 0;

  const remainingBudget = monthlyBudget - monthlySpent;

  const hasChartActivity = chartData.some(
    (item) => item.income > 0 || item.expenses > 0
  );

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeMobileMenu}
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white shadow-xl transition-transform duration-300 ease-in-out lg:w-64 lg:translate-x-0 lg:shadow-none ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-slate-100 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Wallet size={22} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                FinTrack
              </h1>
              <p className="text-xs text-slate-400">Personal Finance</p>
            </div>
          </div>

          <button
            onClick={closeMobileMenu}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close menu"
          >
            <X size={22} />
          </button>
        </div>

        <div className="px-4 pt-8">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.to === "/"}
                onClick={closeMobileMenu}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  }`
                }
              >
                <item.icon size={19} />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="mt-auto px-5 pb-6 pt-5">
          <p className="text-center text-xs text-slate-400">
            FinTrack v1.0
          </p>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md sm:px-5 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={23} />
            </button>

            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Dashboard
              </h2>
              <p className="hidden text-xs text-slate-400 sm:block">
                Here's your financial overview
              </p>
            </div>
          </div>

          <DashboardActions />
        </header>

        <div className="mx-auto max-w-7xl space-y-7 p-4 sm:p-5 md:p-8">
          {/* WELCOME */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Welcome back!
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Here's what's happening with your money.
              </p>
            </div>

            <button
              onClick={loadDashboard}
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>

          {/* ERROR MESSAGE */}
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <p>{error}</p>

              <button
                onClick={loadDashboard}
                disabled={loading}
                className="font-semibold underline disabled:opacity-50"
              >
                Try again
              </button>
            </div>
          )}

          {loading ? (
            /* LOADING STATE */
            <div className="space-y-5">
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="h-4 w-28 rounded bg-slate-200" />
                    <div className="mt-7 h-7 w-36 rounded bg-slate-200" />
                    <div className="mt-3 h-3 w-24 rounded bg-slate-100" />
                  </div>
                ))}
              </div>

              <div className="grid gap-5 xl:grid-cols-3">
                <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white xl:col-span-2" />
                <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              </div>

              <p className="text-center text-sm text-slate-400">
                Loading your financial data...
              </p>
            </div>
          ) : !summary ? (
            /* FAILED INITIAL LOAD */
            <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
              <Wallet className="mx-auto text-slate-300" size={38} />
              <h3 className="mt-4 font-bold text-slate-900">
                Dashboard data unavailable
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                We couldn't retrieve your financial information.
              </p>
              <button
                onClick={loadDashboard}
                className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Retry loading
              </button>
            </div>
          ) : (
            <>
              {/* STATISTICS */}
              <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title="Monthly Balance"
                  value={formatCurrency(balance)}
                  icon={Wallet}
                  change="Income minus expenses"
                />

                <StatCard
                  title="Total Income"
                  value={formatCurrency(income)}
                  icon={ArrowDownRight}
                  change="This month"
                  positive
                />

                <StatCard
                  title="Total Expenses"
                  value={formatCurrency(expenses)}
                  icon={ArrowUpRight}
                  change="This month"
                />

                <StatCard
                  title="Savings Rate"
                  value={`${savingsRate.toFixed(1)}%`}
                  icon={ChartNoAxesCombined}
                  change="Based on this month's income"
                  positive={savingsRate > 0}
                />
              </section>

              {/* CHART AND BUDGET */}
              <section className="grid gap-5 xl:grid-cols-3">
                <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 md:p-6 xl:col-span-2">
                  <h3 className="font-bold text-slate-900">
                    Financial Overview
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Income vs expenses · Last 6 months
                  </p>

                  {hasChartActivity ? (
                    <>
                      <div className="mt-6 flex gap-5 text-xs text-slate-500">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                          Income
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                          Expenses
                        </span>
                      </div>

                      <div className="mt-5 h-64 w-full sm:h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <defs>
                              <linearGradient
                                id="incomeFill"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.18} />
                                <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                              </linearGradient>

                              <linearGradient
                                id="expenseFill"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.16} />
                                <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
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
                              tick={{ fill: "#94a3b8", fontSize: 12 }}
                            />

                            <YAxis
                              width={55}
                              axisLine={false}
                              tickLine={false}
                              tick={{ fill: "#94a3b8", fontSize: 11 }}
                            />

                            <Tooltip
                              formatter={(value) =>
                                `₹${Number(value).toLocaleString("en-IN")}`
                              }
                            />

                            <Area
                              type="monotone"
                              dataKey="income"
                              name="Income"
                              stroke="#2563eb"
                              strokeWidth={2.5}
                              fill="url(#incomeFill)"
                            />

                            <Area
                              type="monotone"
                              dataKey="expenses"
                              name="Expenses"
                              stroke="#22d3ee"
                              strokeWidth={2.5}
                              fill="url(#expenseFill)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-64 flex-col items-center justify-center text-center">
                      <ChartNoAxesCombined size={38} className="text-slate-300" />
                      <p className="mt-3 font-semibold text-slate-700">
                        No financial activity yet
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Your income and expenses will appear here.
                      </p>
                    </div>
                  )}
                </div>

                {/* MONTHLY BUDGET */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
                  <h3 className="font-bold text-slate-900">
                    Monthly Budget
                  </h3>
                  <p className="mt-1 text-sm text-slate-400">
                    Your spending limit
                  </p>

                  {monthlyBudget > 0 ? (
                    <>
                      <div className="my-9 flex justify-center">
                        <div
                          className="flex h-48 w-48 flex-col items-center justify-center rounded-full border-[14px]"
                          style={{
                            borderColor:
                              monthlySpent > monthlyBudget
                                ? "#dc2626"
                                : "#2563eb",
                          }}
                        >
                          <span className="text-3xl font-bold text-slate-900">
                            {Math.round(budgetPercentage)}%
                          </span>
                          <span className="mt-1 text-xs text-slate-400">
                            Budget used
                          </span>
                        </div>
                      </div>

                      <div className="space-y-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Spent</span>
                          <span className="font-semibold text-slate-900">
                            {formatCurrency(monthlySpent)}
                          </span>
                        </div>

                        <div className="flex justify-between text-sm">
                          <span className="text-slate-500">Remaining</span>
                          <span
                            className={`font-semibold ${
                              remainingBudget < 0
                                ? "text-red-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {formatCurrency(remainingBudget)}
                          </span>
                        </div>

                        <div className="h-2 rounded-full bg-slate-100">
                          <div
                            className={`h-2 rounded-full transition-all ${
                              monthlySpent > monthlyBudget
                                ? "bg-red-600"
                                : "bg-blue-600"
                            }`}
                            style={{ width: `${budgetPercentage}%` }}
                          />
                        </div>

                        <p className="text-xs text-slate-400">
                          {formatCurrency(monthlyBudget)} total monthly budget
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex min-h-64 flex-col items-center justify-center text-center">
                      <Wallet size={38} className="text-slate-300" />
                      <p className="mt-3 font-semibold text-slate-700">
                        No budget created
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        Set a monthly budget to monitor your spending.
                      </p>
                      <NavLink
                        to="/budgets"
                        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                      >
                        <Plus size={16} />
                        Create Budget
                      </NavLink>
                    </div>
                  )}
                </div>
              </section>

              {/* RECENT TRANSACTIONS */}
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-slate-100 p-5 md:px-6">
                  <div>
                    <h3 className="font-bold text-slate-900">
                      Recent Transactions
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Your latest financial activity
                    </p>
                  </div>

                  <NavLink
                    to="/transactions"
                    className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    View all
                  </NavLink>
                </div>

                {transactions.length === 0 ? (
                  <div className="px-6 py-12 text-center">
                    <ArrowLeftRight
                      size={38}
                      className="mx-auto text-slate-300"
                    />
                    <p className="mt-3 font-semibold text-slate-700">
                      No transactions yet
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Add your first income or expense to see it here.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {transactions.slice(0, 5).map((transaction) => {
                      const category = categories.find(
                        (item) => item.id === transaction.category_id
                      );

                      const isIncome =
                        transaction.transaction_type === "income";

                      return (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between gap-3 px-4 py-4 sm:px-5 md:px-6"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <div
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                isIncome
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-orange-50 text-orange-600"
                              }`}
                            >
                              {isIncome ? (
                                <Wallet size={19} />
                              ) : (
                                <CreditCard size={19} />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-800">
                                {transaction.title}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {category?.name || "Uncategorized"} ·{" "}
                                {formatDate(transaction.transaction_date)}
                              </p>
                            </div>
                          </div>

                          <p
                            className={`shrink-0 text-sm font-bold ${
                              isIncome
                                ? "text-emerald-600"
                                : "text-slate-800"
                            }`}
                          >
                            {isIncome ? "+" : "-"}
                            {formatCurrency(transaction.amount_paise)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}

          <p className="pb-3 text-center text-xs text-slate-400">
            FinTrack · Manage your money with confidence
          </p>
        </div>
      </main>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon: Icon,
  change,
  positive = false,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  change: string;
  positive?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
          <Icon size={19} />
        </div>
      </div>

      <h3 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </h3>

      <p
        className={`mt-2 text-xs font-medium ${
          positive ? "text-emerald-600" : "text-slate-400"
        }`}
      >
        {change}
      </p>
    </div>
  );
}

export default Dashboard;
