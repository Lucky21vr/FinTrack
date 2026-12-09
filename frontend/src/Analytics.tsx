
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarDays,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import api from "./api";

interface CategoryBreakdown {
  category_id: number;
  category_name: string;
  total_paise: number;
}

interface AnalyticsData {
  period: {
    month: number;
    year: number;
  };
  total_income_paise: number;
  total_expenses_paise: number;
  balance_paise: number;
  category_breakdown: CategoryBreakdown[];
}

const CHART_COLORS = [
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#64748b",
];

function Analytics() {
  const navigate = useNavigate();
  const currentDate = new Date();

  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const formatMoney = (paise: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(paise / 100);

  const loadAnalytics = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/analytics/summary", {
        params: { month, year },
      });

      setData(response.data);
    } catch (err: any) {
      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        navigate("/login", { replace: true });
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to load financial analytics. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [month, year, navigate]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const categoryData =
    data?.category_breakdown.map((item) => ({
      name: item.category_name,
      amount: item.total_paise / 100,
    })) || [];

  const comparisonData = data
    ? [
        { name: "Income", amount: data.total_income_paise / 100 },
        { name: "Expenses", amount: data.total_expenses_paise / 100 },
        { name: "Balance", amount: data.balance_paise / 100 },
      ]
    : [];

  const hasTransactions =
    !!data &&
    (data.total_income_paise !== 0 ||
      data.total_expenses_paise !== 0 ||
      categoryData.length > 0);

  const monthName = new Date(year, month - 1).toLocaleString("en-IN", {
    month: "long",
  });

  const SkeletonCard = () => (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="h-4 w-28 rounded bg-slate-200" />
      <div className="mt-5 h-8 w-36 rounded bg-slate-200" />
      <div className="mt-3 h-3 w-24 rounded bg-slate-100" />
    </div>
  );

  const SkeletonChart = () => (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="h-5 w-40 rounded bg-slate-200" />
      <div className="mt-2 h-3 w-56 rounded bg-slate-100" />
      <div className="mt-8 flex h-64 items-end justify-around gap-5 px-6">
        <div className="h-2/3 w-12 rounded-t bg-slate-100" />
        <div className="h-1/2 w-12 rounded-t bg-slate-100" />
        <div className="h-3/4 w-12 rounded-t bg-slate-100" />
        <div className="h-2/5 w-12 rounded-t bg-slate-100" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <button
              onClick={() => navigate("/")}
              className="mb-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              <ArrowLeft size={16} />
              Back to Dashboard
            </button>

            <h1 className="text-2xl font-bold text-slate-900">
              Financial Analytics
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Understand your income, expenses and spending patterns.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2">
              <CalendarDays size={17} className="text-slate-500" />
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="bg-transparent text-sm outline-none"
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option key={index + 1} value={index + 1}>
                    {new Date(2000, index).toLocaleString("en-IN", {
                      month: "long",
                    })}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none"
            >
              {Array.from({ length: 7 }, (_, index) => {
                const selectedYear = currentDate.getFullYear() - 3 + index;

                return (
                  <option key={selectedYear} value={selectedYear}>
                    {selectedYear}
                  </option>
                );
              })}
            </select>

            <button
              onClick={loadAnalytics}
              disabled={loading}
              title="Refresh analytics"
              aria-label="Refresh analytics"
              className="rounded-lg border border-slate-300 bg-white p-2.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-6 flex flex-col justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-red-700">
                Something went wrong
              </p>
              <p className="mt-1 text-sm text-red-600">{error}</p>
            </div>

            <button
              onClick={loadAnalytics}
              disabled={loading}
              className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
            >
              <RefreshCw size={15} />
              Retry
            </button>
          </div>
        )}

        {/* Loading skeletons */}
        {loading ? (
          <>
            <div className="mb-4">
              <div className="mb-3 h-4 w-48 animate-pulse rounded bg-slate-200" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <SkeletonChart />
              <SkeletonChart />
            </div>

            <div className="mt-6 h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />
          </>
        ) : data ? (
          <>
            {/* Summary cards */}
            <div className="mb-7">
              <p className="text-sm font-medium text-slate-500">
                Overview for {monthName} {year}
              </p>

              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Total Income</p>
                    <div className="rounded-lg bg-green-100 p-2 text-green-600">
                      <TrendingUp size={20} />
                    </div>
                  </div>
                  <h2 className="mt-4 text-2xl font-bold text-slate-900">
                    {formatMoney(data.total_income_paise)}
                  </h2>
                  <p className="mt-2 text-xs text-green-600">
                    Money received
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Total Expenses</p>
                    <div className="rounded-lg bg-red-100 p-2 text-red-600">
                      <TrendingDown size={20} />
                    </div>
                  </div>
                  <h2 className="mt-4 text-2xl font-bold text-slate-900">
                    {formatMoney(data.total_expenses_paise)}
                  </h2>
                  <p className="mt-2 text-xs text-red-600">Money spent</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-slate-500">Net Balance</p>
                    <div className="rounded-lg bg-blue-100 p-2 text-blue-600">
                      <Wallet size={20} />
                    </div>
                  </div>
                  <h2
                    className={`mt-4 text-2xl font-bold ${
                      data.balance_paise >= 0
                        ? "text-green-600"
                        : "text-red-600"
                    }`}
                  >
                    {formatMoney(data.balance_paise)}
                  </h2>
                  <p className="mt-2 text-xs text-slate-500">
                    Income minus expenses
                  </p>
                </div>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">
                  Income vs Expenses
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Financial comparison for the selected month.
                </p>

                {hasTransactions ? (
                  <div className="mt-6 h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={comparisonData}
                        margin={{ top: 10, right: 10, left: 10, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="name" />
                        <YAxis
                          tickFormatter={(value) => `₹${value}`}
                          width={75}
                        />
                        <Tooltip
                          formatter={(value) => [
                            formatMoney(Number(value) * 100),
                            "Amount",
                          ]}
                        />
                        <Bar
                          dataKey="amount"
                          fill="#3b82f6"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="flex h-72 flex-col items-center justify-center text-center">
                    <Wallet size={32} className="text-slate-300" />
                    <p className="mt-3 text-sm font-medium text-slate-600">
                      No transaction data yet
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Add income or expenses to see your comparison.
                    </p>
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="font-bold text-slate-900">
                  Expense Breakdown
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  See where your money is being spent.
                </p>

                {categoryData.length === 0 ? (
                  <div className="flex h-72 flex-col items-center justify-center text-center">
                    <Wallet size={32} className="text-slate-300" />
                    <p className="mt-3 text-sm font-medium text-slate-600">
                      No expense data available
                    </p>
                    <p className="mt-1 text-sm text-slate-400">
                      Expenses will appear here once recorded.
                    </p>
                  </div>
                ) : (
                  <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          dataKey="amount"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={90}
                          innerRadius={50}
                          paddingAngle={3}
                        >
                          {categoryData.map((_, index) => (
                            <Cell
                              key={index}
                              fill={CHART_COLORS[index % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => [
                            formatMoney(Number(value) * 100),
                            "Spent",
                          ]}
                        />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            {/* Category-wise expenses */}
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">
                Category-wise Expenses
              </h2>

              {categoryData.length === 0 ? (
                <p className="mt-5 text-center text-sm text-slate-400">
                  No expenses recorded for {monthName} {year}.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {categoryData.map((category, index) => {
                    const total = data.total_expenses_paise / 100;
                    const percentage =
                      total > 0 ? (category.amount / total) * 100 : 0;

                    return (
                      <div key={category.name} className="py-4">
                        <div className="mb-2 flex justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-3 w-3 rounded-full"
                              style={{
                                backgroundColor:
                                  CHART_COLORS[index % CHART_COLORS.length],
                              }}
                            />
                            <span className="text-sm font-medium text-slate-700">
                              {category.name}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-sm font-semibold text-slate-900">
                              {formatMoney(category.amount * 100)}
                            </span>
                            <span className="ml-2 text-xs text-slate-500">
                              {percentage.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(percentage, 100)}%`,
                              backgroundColor:
                                CHART_COLORS[index % CHART_COLORS.length],
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <Wallet size={36} className="mx-auto text-slate-300" />
            <h2 className="mt-4 font-semibold text-slate-700">
              No analytics data available
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Try refreshing the page or selecting another month.
            </p>
            <button
              onClick={loadAnalytics}
              className="mt-5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default Analytics;
