import { useCallback, useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  ArrowLeftRight,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import ConfirmModal from "./components/ConfirmModal";
import { useData } from "./context/DataContext";
import { useToast } from "./context/ToastContext";
import type { Transaction, TransactionType } from "./types";
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  getLocalTodayISO,
} from "./utils/format";

const PAGE_SIZE = 15;

const makeEmptyForm = () => ({
  title: "",
  amount: "",
  transaction_type: "expense" as TransactionType,
  description: "",
  transaction_date: getLocalTodayISO(),
  category_id: "",
});

export default function Transactions() {
  const { categories, dataVersion, invalidateData, getCategoryName } = useData();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);

  const [allTimeTotals, setAllTimeTotals] = useState({
    income: 0,
    expenses: 0,
  });

  // Filters
  const [typeFilter, setTypeFilter] = useState<"all" | TransactionType>("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Modal / Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(makeEmptyForm());
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params: Record<string, string | number> = {
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      };
      if (typeFilter !== "all") params.transaction_type = typeFilter;
      if (categoryFilter) params.category_id = Number(categoryFilter);
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (debouncedSearch) params.search = debouncedSearch;

      const [txRes, summaryRes] = await Promise.all([
        api.get<Transaction[]>("/transactions/", { params }),
        api.get("/analytics/summary"),
      ]);

      setTransactions(txRes.data);
      const headerTotal = Number(txRes.headers["x-total-count"]);
      setTotalCount(Number.isFinite(headerTotal) ? headerTotal : txRes.data.length);
      setAllTimeTotals({
        income: summaryRes.data.total_income_paise || 0,
        expenses: summaryRes.data.total_expenses_paise || 0,
      });
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load transactions. Please try again.")
      );
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, categoryFilter, startDate, endDate, debouncedSearch]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions, dataVersion]);

  const availableCategories = categories.filter(
    (c) => c.category_type === form.transaction_type
  );

  const openAddForm = () => {
    setEditingId(null);
    setForm(makeEmptyForm());
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (tx: Transaction) => {
    setEditingId(tx.id);
    setForm({
      title: tx.title,
      amount: (tx.amount_paise / 100).toString(),
      transaction_type: tx.transaction_type,
      description: tx.description || "",
      transaction_date: tx.transaction_date.slice(0, 10),
      category_id: tx.category_id.toString(),
    });
    setFormError("");
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const amount = Number(form.amount);
    const categoryId = Number(form.category_id);

    if (form.title.trim().length < 2) {
      setFormError("Title must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Enter a valid amount greater than zero.");
      return;
    }
    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      amount_paise: Math.round(amount * 100),
      transaction_type: form.transaction_type,
      description: form.description.trim() || null,
      transaction_date: form.transaction_date,
      category_id: categoryId,
    };

    setSaving(true);
    try {
      if (editingId !== null) {
        await api.put(`/transactions/${editingId}`, payload);
        toast.success("Transaction updated.");
      } else {
        await api.post("/transactions/", payload);
        toast.success("Transaction added.");
      }
      setShowForm(false);
      invalidateData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to save transaction."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/transactions/${deleteTarget.id}`);
      toast.success("Transaction deleted.");
      setDeleteTarget(null);
      if (transactions.length === 1 && page > 1) {
        setPage((p) => p - 1);
      }
      invalidateData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete transaction."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const response = await api.get("/transactions/export/csv", {
        responseType: "blob",
      });
      const blobUrl = URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = blobUrl;
      link.setAttribute("download", "fintrack_transactions.csv");
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
      toast.success("Transactions exported to CSV.");
    } catch (err) {
      toast.error(getErrorMessage(err, "CSV export failed."));
    } finally {
      setExporting(false);
    }
  };

  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    const formData = new FormData();
    formData.append("file", file);

    setImporting(true);
    try {
      const res = await api.post("/transactions/import/csv", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      toast.success(`Imported ${res.data.imported_count} transaction(s).`);
      setPage(1);
      invalidateData();
    } catch (err) {
      toast.error(getErrorMessage(err, "CSV import failed."));
    } finally {
      setImporting(false);
    }
  };

  const clearFilters = () => {
    setTypeFilter("all");
    setCategoryFilter("");
    setStartDate("");
    setEndDate("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const hasActiveFilters =
    typeFilter !== "all" ||
    !!categoryFilter ||
    !!startDate ||
    !!endDate ||
    !!debouncedSearch;

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track, filter, import, and export your income and expenses.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleImportCSV}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload size={15} />
            {importing ? "Importing..." : "Import CSV"}
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download size={15} />
            {exporting ? "Exporting..." : "Export CSV"}
          </button>
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Transaction
          </button>
        </div>
      </div>

      {/* ALL-TIME SUMMARY */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Matching Records
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
            {loading ? "—" : totalCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            All-Time Income
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-emerald-600">
            {formatCurrency(allTimeTotals.income)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            All-Time Expenses
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-rose-600">
            {formatCurrency(allTimeTotals.expenses)}
          </p>
        </div>
      </div>

      {/* SEARCH & FILTERS */}
      <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-52 flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or description..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1">
            {(["all", "income", "expense"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTypeFilter(t);
                  setPage(1);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  typeFilter === t
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
              showFilters || categoryFilter || startDate || endDate
                ? "border-blue-200 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            <SlidersHorizontal size={15} />
            Filters
          </button>

          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="rounded-xl border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            title="Refresh"
            aria-label="Refresh transactions"
          >
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {showFilters && (
          <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.category_type})
                </option>
              ))}
            </select>

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Start date"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              aria-label="End date"
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              Clear all filters
            </button>
          </div>
        )}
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
            onClick={loadTransactions}
            className="font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* TABLE */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {loading ? (
          <div className="space-y-4 p-6">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="flex animate-pulse items-center gap-4 border-b border-slate-100 py-3 last:border-0"
              >
                <div className="h-9 w-9 rounded-xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-44 rounded bg-slate-200" />
                  <div className="h-3 w-28 rounded bg-slate-100" />
                </div>
                <div className="h-4 w-20 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <ArrowLeftRight size={38} className="mx-auto text-slate-300" />
            <p className="mt-4 font-bold text-slate-800">
              {hasActiveFilters
                ? "No matching transactions"
                : "No transactions yet"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {hasActiveFilters
                ? "Try adjusting your search or filter criteria."
                : "Add your first income or expense, or import a CSV."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                onClick={openAddForm}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Add Transaction
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Transaction</th>
                  <th className="px-6 py-3.5">Category</th>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-6 py-3.5">Type</th>
                  <th className="px-6 py-3.5 text-right">Amount</th>
                  <th className="px-6 py-3.5 text-center">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {transactions.map((tx) => {
                  const isIncome = tx.transaction_type === "income";
                  return (
                    <tr
                      key={tx.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-6 py-4">
                        <div className="font-semibold text-slate-900">
                          {tx.title}
                        </div>
                        {tx.description && (
                          <div className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                            {tx.description}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {tx.category?.name || getCategoryName(tx.category_id)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatDate(tx.transaction_date)}
                      </td>
                      <td className="px-6 py-4">
                        {isIncome ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                            <ArrowDownLeft size={13} />
                            Income
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                            <ArrowUpRight size={13} />
                            Expense
                          </span>
                        )}
                      </td>
                      <td
                        className={`tabular-nums px-6 py-4 text-right text-sm font-bold ${
                          isIncome ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {isIncome ? "+" : "-"}
                        {formatCurrency(tx.amount_paise)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditForm(tx)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                            title="Edit transaction"
                            aria-label={`Edit ${tx.title}`}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tx)}
                            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Delete transaction"
                            aria-label={`Delete ${tx.title}`}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINATION */}
        {totalCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 text-sm text-slate-500">
            <span className="tabular-nums">
              Showing {(page - 1) * PAGE_SIZE + 1}–
              {Math.min(page * PAGE_SIZE, totalCount)} of {totalCount}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft size={14} />
                Prev
              </button>
              <span className="tabular-nums text-xs font-medium text-slate-600">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Next
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADD / EDIT MODAL */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editingId !== null ? "Edit Transaction" : "Add Transaction"}
        subtitle="Enter the transaction details below."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-100 p-1">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() =>
                  setForm({ ...form, transaction_type: t, category_id: "" })
                }
                className={`rounded-lg py-2.5 text-sm font-semibold capitalize transition ${
                  form.transaction_type === t
                    ? t === "income"
                      ? "bg-white text-emerald-600 shadow-sm"
                      : "bg-white text-rose-600 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="tx-title"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="tx-title"
              required
              maxLength={150}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Monthly Rent"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="tx-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (₹)
              </label>
              <input
                id="tx-amount"
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                placeholder="0.00"
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Date
              </label>
              <input
                id="tx-date"
                required
                type="date"
                value={form.transaction_date}
                onChange={(e) =>
                  setForm({ ...form, transaction_date: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-cat"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <select
              id="tx-cat"
              required
              value={form.category_id}
              onChange={(e) =>
                setForm({ ...form, category_id: e.target.value })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select category</option>
              {availableCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="tx-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              id="tx-desc"
              rows={2}
              maxLength={500}
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Add a note..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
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
              disabled={saving || availableCategories.length === 0}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : editingId !== null
                  ? "Update"
                  : "Save Transaction"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete transaction?"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" (${formatCurrency(deleteTarget.amount_paise)})?`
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
