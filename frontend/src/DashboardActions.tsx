
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Bell,
  User,
  Plus,
  X,
  ArrowUpRight,
  ArrowDownRight,
} from "lucide-react";
import api from "./api";

interface Transaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: "income" | "expense";
  description?: string;
  transaction_date: string;
}

interface Budget {
  id: number;
  amount_paise: number;
  category_id: number;
  month: number;
  year: number;
}

interface Category {
  id: number;
  name: string;
  category_type: "income" | "expense";
}

function DashboardActions() {
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = async () => {
    try {
      const [transactionResponse, budgetResponse, categoryResponse] =
        await Promise.all([
          api.get("/transactions/"),
          api.get("/budgets/"),
          api.get("/categories/"),
        ]);

      setTransactions(transactionResponse.data);
      setBudgets(budgetResponse.data);
      setCategories(categoryResponse.data);
    } catch (err) {
      console.error("Unable to load dashboard action data:", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return [];

    return transactions.filter((transaction) =>
      `${transaction.title} ${transaction.description || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [search, transactions]);

  const notifications = useMemo(() => {
    const alerts: string[] = [];

    const today = new Date();
    const month = today.getMonth() + 1;
    const year = today.getFullYear();

    const monthlyBudgets = budgets.filter(
      (budget) => budget.month === month && budget.year === year
    );

    monthlyBudgets.forEach((budget) => {
      const category = categories.find(
        (item) => item.id === budget.category_id
      );

      const spent = transactions
        .filter(
          (transaction) =>
            transaction.transaction_type === "expense" &&
            categories.find(
              (item) => item.id === budget.category_id
            )?.id === budget.category_id &&
            transaction.transaction_date.slice(0, 7) ===
              `${year}-${String(month).padStart(2, "0")}`
        )
        .filter((transaction) => {
          const transactionCategory = (transaction as any).category_id;
          return transactionCategory === budget.category_id;
        })
        .reduce((total, transaction) => total + transaction.amount_paise, 0);

      if (spent >= budget.amount_paise) {
        alerts.push(
          `${category?.name || "A category"} budget has been reached or exceeded.`
        );
      } else if (spent >= budget.amount_paise * 0.8) {
        alerts.push(
          `You've used 80% or more of your ${category?.name || "category"} budget.`
        );
      }
    });

    if (transactions.length > 0) {
      alerts.push(
        `You have ${transactions.length} transaction(s) recorded in your account.`
      );
    }

    if (alerts.length === 0) {
      alerts.push("You're all caught up. No new alerts.");
    }

    return alerts;
  }, [budgets, categories, transactions]);

  const handleAddTransaction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim() || !amount || Number(amount) <= 0 || !categoryId) {
      setError("Please enter valid transaction details.");
      return;
    }

    setLoading(true);

    try {
      await api.post("/transactions/", {
        title: title.trim(),
        amount_paise: Math.round(Number(amount) * 100),
        transaction_type: type,
        description: description.trim(),
        transaction_date: date,
        category_id: Number(categoryId),
      });

      setSuccess("Transaction added successfully!");

      setTitle("");
      setAmount("");
      setDescription("");
      setCategoryId("");
      setType("expense");
      setDate(new Date().toISOString().slice(0, 10));

      await loadData();

      window.dispatchEvent(new Event("fintrack:transaction-updated"));

      setTimeout(() => {
        setAddOpen(false);
        setSuccess("");
      }, 900);
    } catch (err: any) {
      setError(
        err.response?.data?.detail || "Unable to add transaction."
      );
    } finally {
      setLoading(false);
    }
  };

  const visibleCategories = categories.filter(
    (category) => category.category_type === type
  );

  return (
    <div className="flex items-center gap-3">
      {/* SEARCH */}
      <div className="relative">
        <button
          onClick={() => {
            setSearchOpen(!searchOpen);
            setNotificationOpen(false);
          }}
          className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
          title="Search transactions"
        >
          <Search size={20} />
        </button>

        {searchOpen && (
          <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">
                Search transactions
              </h3>
              <button onClick={() => setSearchOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title or description..."
              className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />

            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto">
              {search.trim() === "" ? (
                <p className="text-sm text-slate-400">
                  Start typing to search.
                </p>
              ) : filteredTransactions.length === 0 ? (
                <p className="text-sm text-slate-400">
                  No matching transactions found.
                </p>
              ) : (
                filteredTransactions.map((transaction) => (
                  <div
                    key={transaction.id}
                    className="rounded-lg bg-slate-50 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-800">
                        {transaction.title}
                      </p>
                      <p
                        className={`text-sm font-semibold ${
                          transaction.transaction_type === "income"
                            ? "text-green-600"
                            : "text-red-600"
                        }`}
                      >
                        ₹{(transaction.amount_paise / 100).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {transaction.transaction_date}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* NOTIFICATIONS */}
      <div className="relative">
        <button
          onClick={() => {
            setNotificationOpen(!notificationOpen);
            setSearchOpen(false);
          }}
          className="relative rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
          title="Notifications"
        >
          <Bell size={20} />
          {notifications.length > 0 && (
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
          )}
        </button>

        {notificationOpen && (
          <div className="absolute right-0 top-12 z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-800">
                Notifications
              </h3>
              <button onClick={() => setNotificationOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 space-y-3">
              {notifications.map((notification, index) => (
                <div
                  key={index}
                  className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600"
                >
                  {notification}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* PROFILE */}
      <button
        onClick={() => navigate("/settings")}
        className="rounded-xl p-2.5 text-slate-500 hover:bg-slate-100"
        title="Profile and settings"
      >
        <User size={20} />
      </button>

      {/* ADD TRANSACTION */}
      <button
        onClick={() => {
          setAddOpen(true);
          setError("");
          setSuccess("");
        }}
        className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
      >
        <Plus size={18} />
        <span>Add Transaction</span>
      </button>

      {/* ADD TRANSACTION MODAL */}
      {addOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">
                Add Transaction
              </h2>
              <button
                onClick={() => setAddOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddTransaction} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setType("expense");
                    setCategoryId("");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-3 ${
                    type === "expense"
                      ? "border-red-500 bg-red-50 text-red-600"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  <ArrowDownRight size={18} />
                  Expense
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setType("income");
                    setCategoryId("");
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg border p-3 ${
                    type === "income"
                      ? "border-green-500 bg-green-50 text-green-600"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  <ArrowUpRight size={18} />
                  Income
                </button>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Transaction title
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Grocery shopping"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Amount (₹)
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Enter amount"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Category
                </label>
                <select
                  required
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 outline-none focus:border-blue-500"
                >
                  <option value="">Select category</option>
                  {visibleCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Date
                </label>
                <input
                  required
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Description (optional)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="Add a note..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </p>
              )}

              {success && (
                <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                  {success}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {loading ? "Saving..." : "Save Transaction"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardActions;
