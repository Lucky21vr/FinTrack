
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  ArrowLeftRight,
  ArrowLeft,
} from "lucide-react";

interface Category {
  id: number;
  name: string;
  category_type: "income" | "expense";
}

interface Transaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: "income" | "expense";
  description?: string | null;
  transaction_date: string;
  category_id: number;
}

const emptyForm = {
  title: "",
  amount: "",
  transaction_type: "expense" as "income" | "expense",
  description: "",
  transaction_date: new Date().toISOString().slice(0, 10),
  category_id: "",
};

function getErrorMessage(err: any, fallback: string) {
  const detail = err.response?.data?.detail;
  return typeof detail === "string" ? detail : fallback;
}

function Transactions() {
  const navigate = useNavigate();

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [transactionResponse, categoryResponse] = await Promise.all([
        api.get("/transactions/"),
        api.get("/categories/"),
      ]);

      setTransactions(
        [...transactionResponse.data].sort((a, b) =>
          b.transaction_date.localeCompare(a.transaction_date)
        )
      );

      setCategories(categoryResponse.data);
      return true;
    } catch (err: any) {
      console.error("Transactions loading error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return false;
      }

      setError(
        getErrorMessage(
          err,
          "Unable to load transactions. Please try again."
        )
      );

      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const notifyDashboard = () => {
    window.dispatchEvent(new Event("fintrack:transaction-updated"));
  };

  const availableCategories = categories.filter(
    (category) => category.category_type === form.transaction_type
  );

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setError("");
    setShowForm(true);
  };

  const openEditForm = (transaction: Transaction) => {
    setEditingId(transaction.id);

    setForm({
      title: transaction.title,
      amount: (transaction.amount_paise / 100).toString(),
      transaction_type: transaction.transaction_type,
      description: transaction.description || "",
      transaction_date: transaction.transaction_date.slice(0, 10),
      category_id: transaction.category_id.toString(),
    });

    setFormError("");
    setError("");
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const amount = Number(form.amount);
    const categoryId = Number(form.category_id);

    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Please enter a valid amount greater than zero.");
      return;
    }

    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }

    if (!form.title.trim()) {
      setFormError("Please enter a transaction title.");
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
      } else {
        await api.post("/transactions/", payload);
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);

      notifyDashboard();
      await loadData();
    } catch (err: any) {
      console.error("Transaction save error:", err);

      setFormError(
        getErrorMessage(
          err,
          "Unable to save transaction. Please check your details."
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this transaction?"
      )
    ) {
      return;
    }

    setDeletingId(id);
    setError("");

    try {
      await api.delete(`/transactions/${id}`);

      notifyDashboard();
      await loadData();
    } catch (err: any) {
      console.error("Transaction deletion error:", err);

      setError(
        getErrorMessage(err, "Unable to delete this transaction.")
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filteredTransactions = transactions.filter((transaction) => {
    const matchesType =
      filter === "all" || transaction.transaction_type === filter;

    const searchText = search.trim().toLowerCase();

    const matchesSearch =
      transaction.title.toLowerCase().includes(searchText) ||
      (transaction.description || "").toLowerCase().includes(searchText);

    return matchesType && matchesSearch;
  });

  const formatCurrency = (paise: number) =>
    (paise / 100).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });

  const formatDate = (date: string) =>
    new Date(date.slice(0, 10) + "T00:00:00").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const categoryName = (id: number) =>
    categories.find((category) => category.id === id)?.name || "Unknown";

  const totalIncome = transactions
    .filter((item) => item.transaction_type === "income")
    .reduce((sum, item) => sum + item.amount_paise, 0);

  const totalExpenses = transactions
    .filter((item) => item.transaction_type === "expense")
    .reduce((sum, item) => sum + item.amount_paise, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-5 md:p-8">
      <div className="mx-auto max-w-7xl">

        {/* BACK BUTTON */}
        <button
          onClick={() => navigate("/")}
          className="mb-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>

        {/* HEADER */}
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Transactions
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage your income and expenses in one place.
            </p>
          </div>

          <button
            onClick={openAddForm}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
          >
            <Plus size={19} />
            Add Transaction
          </button>
        </div>

        {/* SUMMARY CARDS */}
        <div className="mb-7 grid gap-5 md:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Total Transactions</p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">
              {loading ? "—" : transactions.length}
            </h2>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Total Income</p>
            <h2 className="mt-2 text-2xl font-bold text-emerald-600">
              {loading ? "—" : formatCurrency(totalIncome)}
            </h2>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">Total Expenses</p>
            <h2 className="mt-2 text-2xl font-bold text-red-600">
              {loading ? "—" : formatCurrency(totalExpenses)}
            </h2>
          </div>
        </div>

        {/* PAGE ERROR */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <p>{error}</p>
            <button
              onClick={loadData}
              disabled={loading}
              className="font-semibold underline disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* ADD / EDIT FORM */}
        {showForm && (
          <div className="mb-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-900">
                {editingId !== null ? "Edit Transaction" : "Add Transaction"}
              </h2>

              <button
                onClick={() => setShowForm(false)}
                className="text-slate-500 hover:text-slate-900"
                aria-label="Close form"
              >
                <X size={21} />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Transaction Type
                </label>
                <select
                  value={form.transaction_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      transaction_type: e.target.value as "income" | "expense",
                      category_id: "",
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 p-3"
                >
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Title
                </label>
                <input
                  required
                  maxLength={150}
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  placeholder="e.g. Grocery shopping"
                  className="w-full rounded-lg border border-slate-300 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Amount (₹)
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
                  placeholder="Enter amount"
                  className="w-full rounded-lg border border-slate-300 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Category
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
                  {availableCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>

                {availableCategories.length === 0 && (
                  <p className="mt-1 text-xs text-amber-600">
                    No categories available for this transaction type.
                    Create one before adding a transaction.
                  </p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Date
                </label>
                <input
                  required
                  type="date"
                  value={form.transaction_date}
                  onChange={(e) =>
                    setForm({ ...form, transaction_date: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 p-3"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Description
                </label>
                <input
                  maxLength={500}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Optional description"
                  className="w-full rounded-lg border border-slate-300 p-3"
                />
              </div>

              <div className="flex flex-wrap gap-3 md:col-span-2">
                <button
                  type="submit"
                  disabled={saving || availableCategories.length === 0}
                  className="rounded-lg bg-blue-600 px-6 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editingId !== null
                      ? "Update Transaction"
                      : "Save Transaction"}
                </button>

                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-6 py-3 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SEARCH AND FILTERS */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
          <div className="relative min-w-56 flex-1">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search transactions..."
              className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {["all", "income", "expense"].map((type) => (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${
                  filter === type
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {type === "all" ? "All" : type}
              </button>
            ))}

            <button
              onClick={loadData}
              disabled={loading}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              title="Refresh transactions"
              aria-label="Refresh transactions"
            >
              <RefreshCw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>
        </div>

        {/* TRANSACTIONS TABLE */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {loading ? (
            <div className="space-y-4 p-6">
              {[1, 2, 3, 4, 5].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse items-center gap-4 border-b border-slate-100 py-4 last:border-0"
                >
                  <div className="h-10 w-10 rounded-lg bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-40 rounded bg-slate-200" />
                    <div className="h-3 w-24 rounded bg-slate-100" />
                  </div>
                  <div className="h-4 w-20 rounded bg-slate-200" />
                </div>
              ))}
              <p className="text-center text-sm text-slate-400">
                Loading transactions...
              </p>
            </div>
          ) : error ? (
            <div className="px-6 py-12 text-center">
              <p className="font-semibold text-slate-700">
                Transactions couldn't be loaded
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Check your connection and try again.
              </p>
              <button
                onClick={loadData}
                className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                Try again
              </button>
            </div>
          ) : transactions.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <ArrowLeftRight
                size={40}
                className="mx-auto text-slate-300"
              />
              <p className="mt-4 font-semibold text-slate-800">
                No transactions yet
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Add your first income or expense to start tracking your money.
              </p>
              <button
                onClick={openAddForm}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={17} />
                Add your first transaction
              </button>
            </div>
          ) : filteredTransactions.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Search size={38} className="mx-auto text-slate-300" />
              <p className="mt-4 font-semibold text-slate-800">
                No matching transactions
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Try changing your search term or transaction filter.
              </p>
              <button
                onClick={() => {
                  setSearch("");
                  setFilter("all");
                }}
                className="mt-4 text-sm font-semibold text-blue-600 hover:text-blue-700"
              >
                Clear search and filters
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[750px] text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Transaction</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Date</th>
                    <th className="px-6 py-4">Type</th>
                    <th className="px-6 py-4 text-right">Amount</th>
                    <th className="px-6 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.map((transaction) => (
                    <tr key={transaction.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4">
                        <div className="font-medium text-slate-900">
                          {transaction.title}
                        </div>
                        {transaction.description && (
                          <div className="mt-1 text-xs text-slate-500">
                            {transaction.description}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600">
                        {categoryName(transaction.category_id)}
                      </td>

                      <td className="px-6 py-4 text-sm text-slate-600">
                        {formatDate(transaction.transaction_date)}
                      </td>

                      <td className="px-6 py-4">
                        {transaction.transaction_type === "income" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                            <ArrowDownLeft size={14} />
                            Income
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
                            <ArrowUpRight size={14} />
                            Expense
                          </span>
                        )}
                      </td>

                      <td
                        className={`px-6 py-4 text-right font-semibold ${
                          transaction.transaction_type === "income"
                            ? "text-emerald-600"
                            : "text-red-600"
                        }`}
                      >
                        {transaction.transaction_type === "income" ? "+" : "-"}
                        {formatCurrency(transaction.amount_paise)}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-center gap-3">
                          <button
                            onClick={() => openEditForm(transaction)}
                            disabled={deletingId !== null}
                            className="text-slate-500 hover:text-blue-600 disabled:opacity-40"
                            title="Edit transaction"
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            onClick={() => handleDelete(transaction.id)}
                            disabled={deletingId !== null}
                            className="text-slate-500 hover:text-red-600 disabled:opacity-40"
                            title="Delete transaction"
                          >
                            {deletingId === transaction.id ? (
                              <RefreshCw size={17} className="animate-spin" />
                            ) : (
                              <Trash2 size={17} />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="mt-4 text-sm text-slate-500">
          Showing {filteredTransactions.length} of {transactions.length} transactions
        </p>
      </div>
    </div>
  );
}

export default Transactions;
