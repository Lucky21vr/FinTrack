import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Pencil, RefreshCw, Wallet } from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import ConfirmModal from "./components/ConfirmModal";
import { useData } from "./context/DataContext";
import { useToast } from "./context/ToastContext";
import type { Budget, Transaction } from "./types";
import { formatCurrency, getErrorMessage, getMonthName } from "./utils/format";

export default function Budgets() {
  const { categories, dataVersion, invalidateData, getCategoryName } = useData();
  const toast = useToast();

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [expenses, setExpenses] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    category_id: "",
    amount: "",
    month: String(currentMonth),
    year: String(currentYear),
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.category_type === "expense"),
    [categories]
  );

  const yearOptions = useMemo(
    () => Array.from({ length: 7 }, (_, i) => currentYear - 2 + i),
    [currentYear]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const monthStr = String(selectedMonth).padStart(2, "0");
      const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();

      const [budgetRes, txRes] = await Promise.all([
        api.get<Budget[]>("/budgets/", {
          params: { month: selectedMonth, year: selectedYear },
        }),
        api.get<Transaction[]>("/transactions/", {
          params: {
            transaction_type: "expense",
            start_date: `${selectedYear}-${monthStr}-01`,
            end_date: `${selectedYear}-${monthStr}-${lastDay}`,
          },
        }),
      ]);

      setBudgets(budgetRes.data);
      setExpenses(txRes.data);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load budgets. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear]);

  useEffect(() => {
    loadData();
  }, [loadData, dataVersion]);

  const spentByCategory = useMemo(() => {
    const map = new Map<number, number>();
    for (const tx of expenses) {
      map.set(tx.category_id, (map.get(tx.category_id) || 0) + tx.amount_paise);
    }
    return map;
  }, [expenses]);

  const totalBudget = useMemo(
    () => budgets.reduce((sum, b) => sum + b.amount_paise, 0),
    [budgets]
  );

  const totalSpent = useMemo(
    () =>
      budgets.reduce(
        (sum, b) => sum + (spentByCategory.get(b.category_id) || 0),
        0
      ),
    [budgets, spentByCategory]
  );

  const remainingBudget = totalBudget - totalSpent;
  const monthName = getMonthName(selectedMonth, selectedYear);

  const openAddForm = () => {
    setEditingId(null);
    setForm({
      category_id: "",
      amount: "",
      month: String(selectedMonth),
      year: String(selectedYear),
    });
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (budget: Budget) => {
    setEditingId(budget.id);
    setForm({
      category_id: String(budget.category_id),
      amount: String(budget.amount_paise / 100),
      month: String(budget.month),
      year: String(budget.year),
    });
    setFormError("");
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const amount = Number(form.amount);
    const categoryId = Number(form.category_id);
    const month = Number(form.month);
    const year = Number(form.year);

    if (!Number.isFinite(amount) || Math.round(amount * 100) <= 0) {
      setFormError("Enter a valid budget amount of at least ₹0.01.");
      return;
    }
    if (!categoryId || month < 1 || month > 12 || year < 2020 || year > 2100) {
      setFormError("Please select a valid category, month, and year (2020–2100).");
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
        toast.success("Budget updated.");
      } else {
        await api.post("/budgets/", payload);
        toast.success("Budget created.");
      }
      setShowForm(false);
      invalidateData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to save budget."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/budgets/${deleteTarget.id}`);
      toast.success("Budget deleted.");
      setDeleteTarget(null);
      invalidateData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete budget."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Budgets
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Plan monthly spending limits and get alerted at 80%.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          disabled={expenseCategories.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={16} />
          Create Budget
        </button>
      </div>

      {/* MONTH SELECTOR */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <span className="text-sm font-medium text-slate-600">Period:</span>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500"
        >
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i + 1} value={i + 1}>
              {getMonthName(i + 1)}
            </option>
          ))}
        </select>

        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-500"
        >
          {yearOptions.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="ml-auto rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          title="Refresh"
          aria-label="Refresh budgets"
        >
          <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadData}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Budget
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
            {loading ? "—" : formatCurrency(totalBudget)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Spent
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-rose-600">
            {loading ? "—" : formatCurrency(totalSpent)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {remainingBudget < 0 ? "Over Budget" : "Remaining"}
          </p>
          <p
            className={`tabular-nums mt-3 text-2xl font-extrabold ${
              remainingBudget < 0 ? "text-rose-600" : "text-emerald-600"
            }`}
          >
            {loading ? "—" : formatCurrency(Math.abs(remainingBudget))}
          </p>
        </div>
      </div>

      {/* BUDGET CARDS */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Wallet size={40} className="mx-auto text-slate-300" />
          <h3 className="mt-4 font-bold text-slate-800">
            No budgets for {monthName} {selectedYear}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Create a category budget to track your monthly spending limits.
          </p>
          {expenseCategories.length > 0 && (
            <button
              type="button"
              onClick={openAddForm}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} />
              Create your first budget
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {budgets.map((budget) => {
            const spent = spentByCategory.get(budget.category_id) || 0;
            const pct =
              budget.amount_paise > 0 ? (spent / budget.amount_paise) * 100 : 0;
            const exceeded = spent > budget.amount_paise;
            const warning = !exceeded && pct >= 80;

            return (
              <div
                key={budget.id}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs transition hover:border-slate-300"
              >
                <div className="mb-4 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {getCategoryName(budget.category_id)}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {monthName} {budget.year}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <span
                      className={`mr-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        exceeded
                          ? "bg-rose-50 text-rose-700"
                          : warning
                            ? "bg-amber-50 text-amber-700"
                            : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {exceeded ? "Exceeded" : warning ? "Near limit" : "On track"}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditForm(budget)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
                      title="Edit budget"
                      aria-label="Edit budget"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(budget)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete budget"
                      aria-label="Delete budget"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-slate-500">Spent</span>
                  <span
                    className={`tabular-nums font-semibold ${
                      exceeded ? "text-rose-600" : "text-slate-900"
                    }`}
                  >
                    {formatCurrency(spent)} /{" "}
                    {formatCurrency(budget.amount_paise)}
                  </span>
                </div>

                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      exceeded
                        ? "bg-rose-500"
                        : warning
                          ? "bg-amber-500"
                          : "bg-blue-600"
                    }`}
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>

                <div className="mt-3 flex justify-between text-xs">
                  <span
                    className={`tabular-nums font-medium ${
                      exceeded
                        ? "text-rose-600"
                        : warning
                          ? "text-amber-600"
                          : "text-slate-500"
                    }`}
                  >
                    {pct.toFixed(1)}% used
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      exceeded ? "text-rose-600" : "text-emerald-600"
                    }`}
                  >
                    {exceeded
                      ? `${formatCurrency(spent - budget.amount_paise)} over`
                      : `${formatCurrency(budget.amount_paise - spent)} left`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editingId !== null ? "Edit Budget" : "Create Budget"}
        subtitle="Set a spending cap for an expense category."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="bud-cat"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Expense Category
            </label>
            <select
              id="bud-cat"
              required
              value={form.category_id}
              onChange={(e) =>
                setForm({ ...form, category_id: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select category</option>
              {expenseCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="bud-amount"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Monthly Limit (₹)
            </label>
            <input
              id="bud-amount"
              required
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="e.g. 5000"
              className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="bud-month"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Month
              </label>
              <select
                id="bud-month"
                value={form.month}
                onChange={(e) => setForm({ ...form, month: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {getMonthName(i + 1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="bud-year"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Year
              </label>
              <input
                id="bud-year"
                required
                type="number"
                min="2020"
                max="2100"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingId !== null
                  ? "Update Budget"
                  : "Save Budget"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete budget?"
        message={
          deleteTarget
            ? `Delete the ${getCategoryName(deleteTarget.category_id)} budget for ${getMonthName(deleteTarget.month, deleteTarget.year)} ${deleteTarget.year}?`
            : ""
        }
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
