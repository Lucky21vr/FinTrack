import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Bell,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import { useData } from "./context/DataContext";
import { useToast } from "./context/ToastContext";
import type { Budget, Transaction, TransactionType } from "./types";
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  getLocalTodayISO,
} from "./utils/format";

interface AlertItem {
  id: string;
  level: "warning" | "danger";
  message: string;
}

export default function DashboardActions() {
  const navigate = useNavigate();
  const { categories, dataVersion, invalidateData, getCategoryName } = useData();
  const toast = useToast();

  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<Transaction[]>([]);
  const [searching, setSearching] = useState(false);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<TransactionType>("expense");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(getLocalTodayISO());

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close popovers on outside click or Escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchRef.current &&
        !searchRef.current.contains(event.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (
        notifRef.current &&
        !notifRef.current.contains(event.target as Node)
      ) {
        setNotificationOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotificationOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  // Load real budget alerts for the current month only (lightweight)
  const loadAlerts = useCallback(async () => {
    const today = new Date();
    const month = today.getMonth() + 1;
    const year = today.getFullYear();
    const monthStr = String(month).padStart(2, "0");
    const lastDay = new Date(year, month, 0).getDate();

    try {
      const [budgetRes, txRes] = await Promise.all([
        api.get<Budget[]>("/budgets/", { params: { month, year } }),
        api.get<Transaction[]>("/transactions/", {
          params: {
            transaction_type: "expense",
            start_date: `${year}-${monthStr}-01`,
            end_date: `${year}-${monthStr}-${lastDay}`,
          },
        }),
      ]);

      const spendingByCategory = new Map<number, number>();
      for (const tx of txRes.data) {
        spendingByCategory.set(
          tx.category_id,
          (spendingByCategory.get(tx.category_id) || 0) + tx.amount_paise
        );
      }

      const nextAlerts: AlertItem[] = [];
      for (const budget of budgetRes.data) {
        const spent = spendingByCategory.get(budget.category_id) || 0;
        const name = getCategoryName(budget.category_id);

        if (spent > budget.amount_paise) {
          nextAlerts.push({
            id: `over-${budget.id}`,
            level: "danger",
            message: `${name} budget exceeded (${formatCurrency(spent)} of ${formatCurrency(budget.amount_paise)}).`,
          });
        } else if (spent >= budget.amount_paise * 0.8) {
          const pct = Math.round((spent / budget.amount_paise) * 100);
          nextAlerts.push({
            id: `warn-${budget.id}`,
            level: "warning",
            message: `${name} budget is ${pct}% used this month.`,
          });
        }
      }
      setAlerts(nextAlerts);
    } catch {
      // Non-critical header alerts fail silently
    }
  }, [getCategoryName]);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts, dataVersion]);

  // Debounced server-side search
  useEffect(() => {
    const query = search.trim();
    if (!searchOpen || !query) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const response = await api.get<Transaction[]>("/transactions/", {
          params: { search: query, limit: 8 },
        });
        setSearchResults(response.data);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [search, searchOpen]);

  const visibleCategories = useMemo(
    () => categories.filter((cat) => cat.category_type === type),
    [categories, type]
  );

  const resetForm = () => {
    setTitle("");
    setAmount("");
    setType("expense");
    setCategoryId("");
    setDescription("");
    setDate(getLocalTodayISO());
    setError("");
  };

  const handleAddTransaction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    const parsedAmount = Number(amount);
    if (!title.trim() || title.trim().length < 2) {
      setError("Title must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Please enter a valid amount greater than zero.");
      return;
    }
    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    setSaving(true);
    try {
      await api.post("/transactions/", {
        title: title.trim(),
        amount_paise: Math.round(parsedAmount * 100),
        transaction_type: type,
        description: description.trim() || null,
        transaction_date: date,
        category_id: Number(categoryId),
      });

      toast.success("Transaction added successfully.");
      resetForm();
      setAddOpen(false);
      invalidateData();
    } catch (err) {
      setError(getErrorMessage(err, "Unable to add transaction."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
      {/* QUICK SEARCH */}
      <div className="relative" ref={searchRef}>
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            setNotificationOpen(false);
          }}
          className="rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          title="Search transactions"
          aria-label="Search transactions"
        >
          <Search size={19} />
        </button>

        {searchOpen && (
          <div className="animate-fade-in-up absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
            <h3 className="text-sm font-bold text-slate-900">
              Quick Search
            </h3>
            <div className="relative mt-2.5">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or description..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
              {!search.trim() ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  Type to search across your transactions.
                </p>
              ) : searching ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  Searching...
                </p>
              ) : searchResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  No matching transactions found.
                </p>
              ) : (
                searchResults.map((tx) => (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate("/transactions");
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">
                        {tx.title}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {tx.category?.name || getCategoryName(tx.category_id)} ·{" "}
                        {formatDate(tx.transaction_date)}
                      </p>
                    </div>
                    <span
                      className={`tabular-nums shrink-0 text-sm font-semibold ${
                        tx.transaction_type === "income"
                          ? "text-emerald-600"
                          : "text-rose-600"
                      }`}
                    >
                      {tx.transaction_type === "income" ? "+" : "-"}
                      {formatCurrency(tx.amount_paise)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* NOTIFICATIONS */}
      <div className="relative" ref={notifRef}>
        <button
          type="button"
          onClick={() => {
            setNotificationOpen((v) => !v);
            setSearchOpen(false);
          }}
          className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          title="Budget alerts"
          aria-label="Budget alerts"
        >
          <Bell size={19} />
          {alerts.length > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          )}
        </button>

        {notificationOpen && (
          <div className="animate-fade-in-up absolute right-0 top-12 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Budget Alerts
              </h3>
              {alerts.length > 0 && (
                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                  {alerts.length} active
                </span>
              )}
            </div>

            <div className="mt-3 space-y-2">
              {alerts.length === 0 ? (
                <div className="flex flex-col items-center py-6 text-center">
                  <CheckCircle2 size={28} className="text-emerald-500" />
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    All caught up!
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    All monthly budgets are comfortably under 80%.
                  </p>
                </div>
              ) : (
                alerts.map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      setNotificationOpen(false);
                      navigate("/budgets");
                    }}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                      alert.level === "danger"
                        ? "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100/70"
                        : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100/70"
                    }`}
                  >
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                    <span className="leading-relaxed">{alert.message}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* QUICK ADD TRANSACTION */}
      <button
        type="button"
        onClick={() => {
          resetForm();
          setAddOpen(true);
        }}
        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-blue-200 transition hover:from-blue-700 hover:to-indigo-700 sm:px-4"
      >
        <Plus size={17} />
        <span className="hidden sm:inline">Add Transaction</span>
        <span className="sm:hidden">Add</span>
      </button>

      {/* QUICK ADD MODAL */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Transaction"
        subtitle="Record a new income or expense entry."
      >
        <form onSubmit={handleAddTransaction} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setType("expense");
                setCategoryId("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition ${
                type === "expense"
                  ? "bg-white text-rose-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ArrowUpRight size={16} />
              Expense
            </button>

            <button
              type="button"
              onClick={() => {
                setType("income");
                setCategoryId("");
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-sm font-semibold transition ${
                type === "income"
                  ? "bg-white text-emerald-600 shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ArrowDownRight size={16} />
              Income
            </button>
          </div>

          <div>
            <label
              htmlFor="qa-title"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Title
            </label>
            <input
              id="qa-title"
              required
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Grocery shopping"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="qa-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (₹)
              </label>
              <input
                id="qa-amount"
                required
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="qa-date"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Date
              </label>
              <input
                id="qa-date"
                required
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="qa-category"
                className="text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <button
                type="button"
                onClick={() => {
                  setAddOpen(false);
                  navigate("/categories");
                }}
                className="text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                Manage categories
              </button>
            </div>
            <select
              id="qa-category"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="">Select category</option>
              {visibleCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {visibleCategories.length === 0 && (
              <p className="mt-1.5 text-xs text-amber-600">
                No {type} categories yet. Create one in Categories first.
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="qa-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <textarea
              id="qa-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Add a note..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              disabled={saving}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || visibleCategories.length === 0}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Transaction"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
