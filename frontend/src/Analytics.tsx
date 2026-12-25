import { useCallback, useEffect, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  CalendarDays,
  RefreshCw,
  Percent,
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
import { useData } from "./context/DataContext";
import type { AnalyticsSummary, TransactionType } from "./types";
import {
  formatCompactCurrency,
  formatCurrency,
  getErrorMessage,
  getMonthName,
} from "./utils/format";

const CHART_COLORS = [
  "#2563eb",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#f97316",
  "#64748b",
];

export default function Analytics() {
  const { dataVersion } = useData();
  const currentDate = new Date();

  const [month, setMonth] = useState(currentDate.getMonth() + 1);
  const [year, setYear] = useState(currentDate.getFullYear());
  const [breakdownType, setBreakdownType] =
    useState<TransactionType>("expense");
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<AnalyticsSummary>("/analytics/summary", {
        params: { month, year, breakdown_type: breakdownType },
      });
      setData(response.data);
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Unable to load financial analytics. Please try again."
        )
      );
    } finally {
      setLoading(false);
    }
  }, [month, year, breakdownType]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, dataVersion]);

  const categoryData =
    data?.category_breakdown.map((item) => ({
      id: item.category_id,
      name: item.category_name,
      total_paise: item.total_paise,
      amount: item.total_paise / 100,
    })) || [];

  const comparisonData = data
    ? [
        {
          name: "Income",
          paise: data.total_income_paise,
          amount: data.total_income_paise / 100,
          color: "#10b981",
        },
        {
          name: "Expenses",
          paise: data.total_expenses_paise,
          amount: data.total_expenses_paise / 100,
          color: "#f43f5e",
        },
        {
          name: "Net Balance",
          paise: data.balance_paise,
          amount: data.balance_paise / 100,
          color: data.balance_paise >= 0 ? "#2563eb" : "#e11d48",
        },
      ]
    : [];

  const totalForBreakdown =
    breakdownType === "expense"
      ? data?.total_expenses_paise || 0
      : data?.total_income_paise || 0;

  const hasTransactions =
    !!data &&
    (data.total_income_paise !== 0 ||
      data.total_expenses_paise !== 0 ||
      categoryData.length > 0);

  const monthName = getMonthName(month, year);

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Financial Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Breakdown for {monthName} {year}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
            <CalendarDays size={16} className="text-slate-400" />
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="bg-transparent text-sm font-medium outline-none"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {getMonthName(i + 1)}
                </option>
              ))}
            </select>
          </div>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium outline-none"
          >
            {Array.from({ length: 7 }, (_, i) => {
              const y = currentDate.getFullYear() - 3 + i;
              return (
                <option key={y} value={y}>
                  {y}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={loadAnalytics}
            disabled={loading}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            title="Refresh analytics"
            aria-label="Refresh analytics"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={loadAnalytics}
            className="font-semibold underline"
          >
            Retry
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
              />
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        </div>
      ) : data ? (
        <>
          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              title="Total Income"
              value={formatCurrency(data.total_income_paise)}
              icon={TrendingUp}
              accent="emerald"
            />
            <MetricCard
              title="Total Expenses"
              value={formatCurrency(data.total_expenses_paise)}
              icon={TrendingDown}
              accent="rose"
            />
            <MetricCard
              title="Net Balance"
              value={formatCurrency(data.balance_paise)}
              icon={Wallet}
              accent={data.balance_paise >= 0 ? "blue" : "rose"}
            />
            <MetricCard
              title="Savings Rate"
              value={`${data.savings_rate.toFixed(1)}%`}
              icon={Percent}
              accent={data.savings_rate > 0 ? "indigo" : "slate"}
            />
          </div>

          {/* CHARTS */}
          <div className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <h2 className="font-bold text-slate-900">Income vs Expenses</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Cash flow comparison for {monthName} {year}.
              </p>

              {hasTransactions ? (
                <div className="mt-6 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={comparisonData}
                      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="name"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val) => formatCompactCurrency(val)}
                        width={62}
                        tick={{ fill: "#64748b", fontSize: 11 }}
                      />
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                        }}
                        formatter={(_, __, item) => [
                          formatCurrency(item?.payload?.paise || 0),
                          "Amount",
                        ]}
                      />
                      <Bar dataKey="amount" radius={[8, 8, 0, 0]} maxBarSize={72}>
                        {comparisonData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <EmptyChart message="No transaction data recorded for this month." />
              )}
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-slate-900">
                    Category Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Distribution across {breakdownType} categories.
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  {(["expense", "income"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setBreakdownType(t)}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                        breakdownType === t
                          ? "bg-white text-blue-600 shadow-xs"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {categoryData.length === 0 ? (
                <EmptyChart
                  message={`No ${breakdownType} entries recorded in ${monthName} ${year}.`}
                />
              ) : (
                <div className="mt-4 h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={92}
                        innerRadius={54}
                        paddingAngle={3}
                      >
                        {categoryData.map((item, idx) => (
                          <Cell
                            key={item.id}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid #e2e8f0",
                        }}
                        formatter={(_, __, item) => [
                          formatCurrency(item?.payload?.total_paise || 0),
                          breakdownType === "expense" ? "Spent" : "Earned",
                        ]}
                      />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* CATEGORY LIST */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="font-bold text-slate-900 capitalize">
              Category-wise {breakdownType}s
            </h2>

            {categoryData.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">
                No {breakdownType} records for {monthName} {year}.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {categoryData.map((cat, idx) => {
                  const pct =
                    totalForBreakdown > 0
                      ? (cat.total_paise / totalForBreakdown) * 100
                      : 0;
                  const color = CHART_COLORS[idx % CHART_COLORS.length];

                  return (
                    <div key={cat.id} className="py-3.5">
                      <div className="mb-2 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="text-sm font-medium text-slate-800">
                            {cat.name}
                          </span>
                        </div>
                        <div className="tabular-nums text-right">
                          <span className="text-sm font-bold text-slate-900">
                            {formatCurrency(cat.total_paise)}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(pct, 100)}%`,
                            backgroundColor: color,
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
      ) : null}
    </div>
  );
}

const accentMap = {
  emerald: { bg: "bg-emerald-50", text: "text-emerald-600" },
  rose: { bg: "bg-rose-50", text: "text-rose-600" },
  blue: { bg: "bg-blue-50", text: "text-blue-600" },
  indigo: { bg: "bg-indigo-50", text: "text-indigo-600" },
  slate: { bg: "bg-slate-100", text: "text-slate-600" },
};

function MetricCard({
  title,
  value,
  icon: Icon,
  accent,
}: {
  title: string;
  value: string;
  icon: React.ElementType;
  accent: keyof typeof accentMap;
}) {
  const styles = accentMap[accent];
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <div className={`rounded-xl p-2 ${styles.bg} ${styles.text}`}>
          <Icon size={17} />
        </div>
      </div>
      <h2 className="tabular-nums mt-4 text-2xl font-extrabold text-slate-900">
        {value}
      </h2>
    </div>
  );
}

function EmptyChart({ message }: { message: string }) {
  return (
    <div className="flex h-72 flex-col items-center justify-center text-center">
      <Wallet size={34} className="text-slate-300" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
