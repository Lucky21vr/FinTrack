
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api";
import {
  Plus,
  Trash2,
  Pencil,
  X,
  RefreshCw,
  Wallet,
} from "lucide-react";

interface Category {
  id: number;
  name: string;
  category_type: string;
}

interface Budget {
  id: number;
  amount_paise: number;
  month: number;
  year: number;
  category_id: number;
}

interface Transaction {
  amount_paise: number;
  transaction_type: string;
  transaction_date: string;
  category_id: number;
}

const emptyForm = {
  category_id: "",
  amount: "",
  month: String(new Date().getMonth() + 1),
  year: String(new Date().getFullYear()),
};

function Budgets() {
  const navigate = useNavigate();

  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [form, setForm] = useState(emptyForm);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedMonth, setSelectedMonth] = useState(
    new Date().getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = useState(
    new Date().getFullYear()
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const monthString = String(selectedMonth).padStart(2, "0");
      const lastDay = new Date(
        selectedYear,
        selectedMonth,
        0
      ).getDate();

      const [budgetResponse, categoryResponse, transactionResponse] =
        await Promise.all([
          api.get("/budgets/", {
            params: { month: selectedMonth, year: selectedYear },
          }),
          api.get("/categories/"),
          api.get("/transactions/", {
            params: {
              transaction_type: "expense",
              start_date: `${selectedYear}-${monthString}-01`,
              end_date: `${selectedYear}-${monthString}-${lastDay}`,
            },
          }),
        ]);

      setBudgets(budgetResponse.data);
      setCategories(categoryResponse.data);
      setTransactions(transactionResponse.data);
    } catch (err: any) {
      console.error("Budget loading error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to load budget information. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const expenseCategories = categories.filter(
    (category) => category.category_type === "expense"
  );

  const getSpent = (categoryId: number) =>
    transactions
      .filter((item) => item.category_id === categoryId)
      .reduce((sum, item) => sum + item.amount_paise, 0);

  const formatCurrency = (paise: number) =>
    (paise / 100).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });

  const openAddForm = () => {
    setEditingId(null);
    setForm({
      ...emptyForm,
      month: String(selectedMonth),
      year: String(selectedYear),
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const openEditForm = (budget: Budget) => {
    setEditingId(budget.id);
    setForm({
      category_id: String(budget.category_id),
      amount: String(budget.amount_paise / 100),
      month: String(budget.month),
      year: String(budget.year),
    });
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const amount = Number(form.amount);
    const categoryId = Number(form.category_id);
    const month = Number(form.month);
    const year = Number(form.year);

    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Enter a valid budget amount greater than zero.");
      return;
    }

    if (Math.round(amount * 100) <= 0) {
      setError("Budget amount must be at least ₹0.01.");
      return;
    }

    if (
      !categoryId ||
      month < 1 ||
      month > 12 ||
      year < 2000 ||
      year > 2100
    ) {
      setError("Please enter a valid category, month and year.");
      return;
    }

    const selectedCategory = expenseCategories.find(
      (category) => category.id === categoryId
    );

    if (!selectedCategory) {
      setError("Please select a valid expense category.");
      return;
    }

    const payload = {
      category_id: categoryId,
      amount_paise: Math.round(amount * 100),
      month,
      year,
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        await api.put(`/budgets/${editingId}`, payload);
        setSuccess("Budget updated successfully.");
      } else {
        await api.post("/budgets/", payload);
        setSuccess("Budget created successfully.");
      }

      setShowForm(false);
      setEditingId(null);

      await loadData();
    } catch (err: any) {
      console.error("Budget save error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to save budget. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Are you sure you want to delete this budget?")) {
      return;
    }

    setDeletingId(id);
    setError("");
    setSuccess("");

    try {
      await api.delete(`/budgets/${id}`);
      setSuccess("Budget deleted successfully.");
      await loadData();
    } catch (err: any) {
      console.error("Budget delete error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to delete budget. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const monthName = new Date(
    selectedYear,
    selectedMonth - 1
  ).toLocaleString("en-IN", { month: "long" });

  const totalBudget = budgets.reduce(
    (sum, budget) => sum + budget.amount_paise,
    0
  );

  const totalSpent = budgets.reduce(
    (sum, budget) => sum + getSpent(budget.category_id),
    0
  );

  const remainingBudget = totalBudget - totalSpent;

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-5 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              onClick={() => navigate("/")}
              className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
            >
              ← Back to Dashboard
            </button>

            <h1 className="text-3xl font-bold text-slate-900">
              Budgets
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Plan your monthly spending and track your limits.
            </p>
          </div>

          <button
            onClick={openAddForm}
            disabled={loading || expenseCategories.length === 0}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={19} />
            Create Budget
          </button>
        </div>

        {/* MONTH FILTER */}
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="text-sm font-medium text-slate-700">
            Select month:
          </label>

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-300 p-2"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2000, i).toLocaleString("en-IN", {
                  month: "long",
                })}
              </option>
            ))}
          </select>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 p-2"
          >
            {Array.from({ length: 7 }, (_, i) => (
              <option key={2025 + i} value={2025 + i}>
                {2025 + i}
              </option>
            ))}
          </select>

          <button
            onClick={loadData}
            disabled={loading}
            className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw
              size={18}
              className={loading ? "animate-spin" : ""}
            />
          </button>
        </div>

        {/* FEEDBACK */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <span>{error}</span>
            <button
              onClick={loadData}
              disabled={loading}
              className="font-semibold underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        {/* SUMMARY */}
        {loading ? (
          <div className="mb-7 grid gap-5 md:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="h-4 w-28 rounded bg-slate-200" />
                <div className="mt-5 h-7 w-36 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-7 grid gap-5 md:grid-cols-3">
            <SummaryCard
              title="Total Budget"
              value={formatCurrency(totalBudget)}
              color="text-slate-900"
            />
            <SummaryCard
              title="Total Spent"
              value={formatCurrency(totalSpent)}
              color="text-red-600"
            />
            <SummaryCard
              title="Remaining Budget"
              value={formatCurrency(remainingBudget)}
              color={
                remainingBudget < 0
                  ? "text-red-600"
                  : "text-emerald-600"
              }
            />
          </div>
        )}

        {/* FORM */}
        {showForm && (
          <div className="mb-7 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-900">
                {editingId !== null ? "Edit Budget" : "Create Budget"}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                aria-label="Close form"
                className="text-slate-500 hover:text-slate-900"
              >
                <X size={21} />
              </button>
            </div>

            {expenseCategories.length === 0 ? (
              <div className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700">
                No expense categories are available. Create an expense
                category before creating a budget.
              </div>
            ) : (
              <form
                onSubmit={handleSave}
                className="grid gap-5 md:grid-cols-2"
              >
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Expense Category
                  </label>

                  <select
                    required
                    value={form.category_id}
                    onChange={(e) =>
                      setForm({ ...form, category_id: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-3"
                  >
                    <option value="">Select category</option>
                    {expenseCategories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Monthly Limit (₹)
                  </label>

                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    placeholder="e.g. 5000"
                    className="w-full rounded-lg border border-slate-300 p-3"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Month
                  </label>

                  <select
                    value={form.month}
                    onChange={(e) =>
                      setForm({ ...form, month: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-3"
                  >
                    {Array.from({ length: 12 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {new Date(2000, i).toLocaleString("en-IN", {
                          month: "long",
                        })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Year
                  </label>

                  <input
                    required
                    type="number"
                    min="2000"
                    max="2100"
                    value={form.year}
                    onChange={(e) =>
                      setForm({ ...form, year: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 p-3"
                  />
                </div>

                <div className="flex flex-wrap gap-3 md:col-span-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving
                      ? "Saving..."
                      : editingId !== null
                        ? "Update Budget"
                        : "Save Budget"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="rounded-lg border border-slate-300 px-6 py-3 text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* BUDGET LIST */}
        <div className="grid gap-5 md:grid-cols-2">
          {loading ? (
            [1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-52 animate-pulse rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="h-5 w-32 rounded bg-slate-200" />
                <div className="mt-7 h-3 rounded bg-slate-100" />
                <div className="mt-5 h-3 w-2/3 rounded bg-slate-100" />
              </div>
            ))
          ) : budgets.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center md:col-span-2">
              <Wallet size={40} className="mx-auto text-slate-300" />

              <h3 className="mt-4 font-semibold text-slate-800">
                No budgets for {monthName} {selectedYear}
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Create a budget to start tracking your spending.
              </p>

              {expenseCategories.length > 0 && (
                <button
                  onClick={openAddForm}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  <Plus size={16} />
                  Create your first budget
                </button>
              )}
            </div>
          ) : (
            budgets.map((budget) => {
              const spent = getSpent(budget.category_id);
              const percentage =
                budget.amount_paise > 0
                  ? (spent / budget.amount_paise) * 100
                  : 0;

              const exceeded = percentage > 100;

              return (
                <div
                  key={budget.id}
                  className="rounded-xl border border-slate-200 bg-white p-6"
                >
                  <div className="mb-5 flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">
                        {categories.find(
                          (category) =>
                            category.id === budget.category_id
                        )?.name || "Unknown category"}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {monthName} {budget.year}
                      </p>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => openEditForm(budget)}
                        className="text-slate-500 hover:text-blue-600"
                        title="Edit budget"
                      >
                        <Pencil size={18} />
                      </button>

                      <button
                        onClick={() => handleDelete(budget.id)}
                        disabled={deletingId === budget.id}
                        className="text-slate-500 hover:text-red-600 disabled:opacity-50"
                        title="Delete budget"
                      >
                        {deletingId === budget.id ? (
                          <RefreshCw
                            size={18}
                            className="animate-spin"
                          />
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mb-2 flex justify-between gap-2 text-sm">
                    <span className="text-slate-500">Spent</span>

                    <span
                      className={`text-right font-semibold ${
                        exceeded ? "text-red-600" : "text-slate-900"
                      }`}
                    >
                      {formatCurrency(spent)} /{" "}
                      {formatCurrency(budget.amount_paise)}
                    </span>
                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        exceeded ? "bg-red-500" : "bg-blue-600"
                      }`}
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm">
                    <span
                      className={
                        exceeded
                          ? "font-medium text-red-600"
                          : "text-slate-500"
                      }
                    >
                      {percentage.toFixed(1)}% used
                    </span>

                    <span
                      className={`font-medium ${
                        exceeded
                          ? "text-red-600"
                          : "text-emerald-600"
                      }`}
                    >
                      {exceeded
                        ? `${formatCurrency(
                            spent - budget.amount_paise
                          )} over budget`
                        : `${formatCurrency(
                            budget.amount_paise - spent
                          )} remaining`}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  color,
}: {
  title: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{title}</p>
      <h2 className={`mt-2 text-2xl font-bold ${color}`}>{value}</h2>
    </div>
  );
}

export default Budgets;
