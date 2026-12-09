
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Repeat,
  CalendarDays,
  Pause,
  Play,
  Trash2,
  RefreshCw,
  X,
  Clock,
  ArrowLeft,
} from "lucide-react";
import api from "./api";

interface Category {
  id: number;
  name: string;
  category_type: "income" | "expense";
}

interface RecurringTransaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: "income" | "expense";
  description: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  start_date: string;
  next_due_date: string;
  end_date: string | null;
  category_id: number;
  is_active: boolean;
}

function Recurring() {
  const navigate = useNavigate();
  const today = new Date().toISOString().split("T")[0];

  const [records, setRecords] = useState<RecurringTransaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [actionId, setActionId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [transactionType, setTransactionType] =
    useState<"expense" | "income">("expense");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] =
    useState<"weekly" | "monthly" | "yearly">("monthly");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");

  const filteredCategories = categories.filter(
    (category) => category.category_type === transactionType
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [recurringResponse, categoryResponse] = await Promise.all([
        api.get("/recurring/"),
        api.get("/categories/"),
      ]);

      setRecords(recurringResponse.data);
      setCategories(categoryResponse.data);
    } catch (err: any) {
      console.error("Recurring loading error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Unable to load recurring transactions. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setTitle("");
    setAmount("");
    setTransactionType("expense");
    setCategoryId("");
    setFrequency("monthly");
    setStartDate(today);
    setEndDate("");
    setDescription("");
  };

  const handleCreate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!title.trim()) {
      setError("Please enter a transaction title.");
      return;
    }

    if (!categoryId) {
      setError("Please select a category.");
      return;
    }

    if (
      !filteredCategories.some(
        (category) => category.id === Number(categoryId)
      )
    ) {
      setError("Please select a valid category for this transaction type.");
      return;
    }

    if (endDate && endDate < startDate) {
      setError("End date cannot be before start date.");
      return;
    }

    const amountPaise = Math.round(Number(amount) * 100);

    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      setError("Enter a valid amount greater than zero.");
      return;
    }

    try {
      setSaving(true);

      await api.post("/recurring/", {
        title: title.trim(),
        amount_paise: amountPaise,
        transaction_type: transactionType,
        description: description.trim() || null,
        frequency,
        start_date: startDate,
        end_date: endDate || null,
        category_id: Number(categoryId),
      });

      setShowForm(false);
      resetForm();
      await loadData();
      setSuccess("Recurring transaction created successfully.");
    } catch (err: any) {
      console.error("Recurring creation error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Could not create recurring transaction. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (record: RecurringTransaction) => {
    setError("");
    setSuccess("");
    setActionId(record.id);

    try {
      await api.patch(`/recurring/${record.id}/status`, null, {
        params: { is_active: !record.is_active },
      });

      await loadData();

      setSuccess(
        record.is_active
          ? "Recurring transaction paused."
          : "Recurring transaction resumed."
      );
    } catch (err: any) {
      console.error("Recurring status error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Could not update transaction status."
      );
    } finally {
      setActionId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this recurring transaction?")) return;

    setError("");
    setSuccess("");
    setActionId(id);

    try {
      await api.delete(`/recurring/${id}`);
      await loadData();
      setSuccess("Recurring transaction deleted successfully.");
    } catch (err: any) {
      console.error("Recurring deletion error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Could not delete recurring transaction."
      );
    } finally {
      setActionId(null);
    }
  };

  const handleProcessDue = async () => {
    if (
      !window.confirm(
        "Process all due recurring schedules now? This may create actual income and expense transactions."
      )
    ) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      setProcessing(true);

      const response = await api.post("/recurring/process-due");

      await loadData();

      setSuccess(
        `${response.data.generated_count} transaction(s) generated successfully.`
      );
    } catch (err: any) {
      console.error("Process due error:", err);

      if (err.response?.status === 401) {
        localStorage.removeItem("fintrack_token");
        window.location.href = "/login";
        return;
      }

      setError(
        err.response?.data?.detail ||
          "Could not process due transactions."
      );
    } finally {
      setProcessing(false);
    }
  };

  const formatMoney = (paise: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(paise / 100);

  const formatDate = (value: string) =>
    new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const activeCount = records.filter((item) => item.is_active).length;
  const pausedCount = records.length - activeCount;

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-7xl">

        {/* HEADER */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <button
              onClick={() => navigate("/")}
              className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-blue-600"
            >
              <ArrowLeft size={17} />
              Back to Dashboard
            </button>

            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                <Repeat size={25} />
              </div>

              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  Recurring Transactions
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Manage your scheduled income and expenses.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleProcessDue}
              disabled={processing || loading}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <RefreshCw
                size={16}
                className={processing ? "animate-spin" : ""}
              />
              {processing ? "Processing..." : "Process Due"}
            </button>

            <button
              onClick={() => {
                setError("");
                setSuccess("");
                setShowForm(true);
              }}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus size={18} />
              Add Schedule
            </button>

            <button
              onClick={loadData}
              disabled={loading}
              title="Refresh schedules"
              className="rounded-lg border border-slate-300 bg-white p-2.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? "animate-spin" : ""}
              />
            </button>
          </div>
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
            className="mb-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
          >
            {success}
          </div>
        )}

        {/* SUMMARY */}
        {loading ? (
          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
              >
                <div className="h-4 w-28 rounded bg-slate-200" />
                <div className="mt-5 h-8 w-16 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <SummaryCard title="Total schedules" value={records.length} />
            <SummaryCard
              title="Active schedules"
              value={activeCount}
              color="text-green-600"
            />
            <SummaryCard
              title="Paused schedules"
              value={pausedCount}
              color="text-orange-500"
            />
          </div>
        )}

        {/* CREATE FORM */}
        {showForm && (
          <div className="mb-7 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Create Recurring Schedule
              </h2>

              <button
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                aria-label="Close form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            {categories.length === 0 ? (
              <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700">
                No categories available. Create a category before adding a
                recurring transaction.
              </p>
            ) : (
              <form onSubmit={handleCreate} className="space-y-5">
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Transaction title
                    </label>
                    <input
                      required
                      maxLength={150}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g. Monthly Rent"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Amount (₹)
                    </label>
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="e.g. 10000"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Transaction type
                    </label>
                    <select
                      value={transactionType}
                      onChange={(e) => {
                        setTransactionType(
                          e.target.value as "income" | "expense"
                        );
                        setCategoryId("");
                      }}
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    >
                      <option value="expense">Expense</option>
                      <option value="income">Income</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Category
                    </label>
                    <select
                      required
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    >
                      <option value="">Select category</option>
                      {filteredCategories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>

                    {filteredCategories.length === 0 && (
                      <p className="mt-1 text-xs text-orange-600">
                        No {transactionType} categories. Create one in
                        Categories first.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Frequency
                    </label>
                    <select
                      value={frequency}
                      onChange={(e) =>
                        setFrequency(
                          e.target.value as "weekly" | "monthly" | "yearly"
                        )
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
                    >
                      <option value="weekly">Weekly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Start date
                    </label>
                    <input
                      required
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      End date (optional)
                    </label>
                    <input
                      type="date"
                      min={startDate}
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-700">
                      Description (optional)
                    </label>
                    <input
                      maxLength={500}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Add a note"
                      className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      resetForm();
                    }}
                    className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={saving || filteredCategories.length === 0}
                    className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {saving ? "Saving..." : "Create Schedule"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* SCHEDULE LIST */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-bold text-slate-900">Your Schedules</h2>
            <p className="mt-1 text-sm text-slate-500">
              Your upcoming recurring income and expenses.
            </p>
          </div>

          {loading ? (
            <div className="divide-y divide-slate-100">
              {[1, 2, 3].map((item) => (
                <div key={item} className="animate-pulse p-5">
                  <div className="h-5 w-40 rounded bg-slate-200" />
                  <div className="mt-3 h-3 w-56 rounded bg-slate-100" />
                  <div className="mt-3 h-3 w-36 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center">
              <Repeat className="mx-auto mb-3 text-slate-300" size={40} />
              <h3 className="font-semibold text-slate-800">
                No recurring schedules yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Create a schedule for rent, subscriptions, salary or other
                regular transactions.
              </p>
              <button
                onClick={() => setShowForm(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                <Plus size={16} />
                Add your first schedule
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {records.map((record) => {
                const category = categories.find(
                  (item) => item.id === record.category_id
                );
                const isBusy = actionId === record.id;

                return (
                  <div
                    key={record.id}
                    className="flex flex-col justify-between gap-4 p-5 md:flex-row md:items-center"
                  >
                    <div className="flex min-w-0 items-start gap-4">
                      <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                        <Repeat size={21} />
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-semibold text-slate-900">
                            {record.title}
                          </h3>
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                              record.is_active
                                ? "bg-green-100 text-green-700"
                                : "bg-orange-100 text-orange-700"
                            }`}
                          >
                            {record.is_active ? "Active" : "Paused"}
                          </span>
                        </div>

                        <p className="mt-1 text-sm text-slate-500">
                          {category?.name || "Category"} ·{" "}
                          {record.frequency.charAt(0).toUpperCase() +
                            record.frequency.slice(1)}
                        </p>

                        {record.description && (
                          <p className="mt-1 text-sm text-slate-500">
                            {record.description}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <CalendarDays size={13} />
                            Starts: {formatDate(record.start_date)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock size={13} />
                            Next due: {formatDate(record.next_due_date)}
                          </span>
                          {record.end_date && (
                            <span>Ends: {formatDate(record.end_date)}</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 md:justify-end">
                      <p
                        className={`text-lg font-bold ${
                          record.transaction_type === "income"
                            ? "text-green-600"
                            : "text-slate-900"
                        }`}
                      >
                        {record.transaction_type === "income" ? "+" : "-"}
                        {formatMoney(record.amount_paise)}
                      </p>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleStatusChange(record)}
                          disabled={isBusy || actionId !== null}
                          title={record.is_active ? "Pause" : "Resume"}
                          className="rounded-lg border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                        >
                          {isBusy ? (
                            <RefreshCw size={17} className="animate-spin" />
                          ) : record.is_active ? (
                            <Pause size={17} />
                          ) : (
                            <Play size={17} />
                          )}
                        </button>

                        <button
                          onClick={() => handleDelete(record.id)}
                          disabled={isBusy || actionId !== null}
                          title="Delete"
                          className="rounded-lg border border-red-200 p-2.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  color = "text-slate-900",
}: {
  title: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{title}</p>
      <h2 className={`mt-2 text-3xl font-bold ${color}`}>{value}</h2>
    </div>
  );
}

export default Recurring;
