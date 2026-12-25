import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Repeat,
  CalendarDays,
  Pause,
  Play,
  Pencil,
  Trash2,
  RefreshCw,
  Clock,
} from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import ConfirmModal from "./components/ConfirmModal";
import { useData } from "./context/DataContext";
import { useToast } from "./context/ToastContext";
import type {
  FrequencyType,
  RecurringTransaction,
  TransactionType,
} from "./types";
import {
  formatCurrency,
  formatDate,
  getErrorMessage,
  getLocalTodayISO,
} from "./utils/format";

export default function Recurring() {
  const { categories, dataVersion, invalidateData, getCategoryName } = useData();
  const toast = useToast();

  const [records, setRecords] = useState<RecurringTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [confirmProcess, setConfirmProcess] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<RecurringTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create / Edit modal state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RecurringTransaction | null>(null);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [transactionType, setTransactionType] =
    useState<TransactionType>("expense");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] = useState<FrequencyType>("monthly");
  const [startDate, setStartDate] = useState(getLocalTodayISO());
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.category_type === transactionType),
    [categories, transactionType]
  );

  const loadRecords = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.get<RecurringTransaction[]>("/recurring/");
      setRecords(response.data);
    } catch (err) {
      setError(
        getErrorMessage(err, "Unable to load recurring schedules.")
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecords();
  }, [loadRecords, dataVersion]);

  const openCreate = () => {
    setEditing(null);
    setTitle("");
    setAmount("");
    setTransactionType("expense");
    setCategoryId("");
    setFrequency("monthly");
    setStartDate(getLocalTodayISO());
    setEndDate("");
    setDescription("");
    setFormError("");
    setShowForm(true);
  };

  const openEdit = (record: RecurringTransaction) => {
    setEditing(record);
    setTitle(record.title);
    setAmount(String(record.amount_paise / 100));
    setTransactionType(record.transaction_type);
    setCategoryId(String(record.category_id));
    setFrequency(record.frequency);
    setStartDate(record.start_date.slice(0, 10));
    setEndDate(record.end_date ? record.end_date.slice(0, 10) : "");
    setDescription(record.description || "");
    setFormError("");
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const amountPaise = Math.round(Number(amount) * 100);
    if (title.trim().length < 2) {
      setFormError("Title must be at least 2 characters.");
      return;
    }
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      setFormError("Enter a valid amount greater than zero.");
      return;
    }
    if (!categoryId) {
      setFormError("Please select a category.");
      return;
    }
    if (endDate && endDate < startDate) {
      setFormError("End date cannot be before start date.");
      return;
    }

    const payload = {
      title: title.trim(),
      amount_paise: amountPaise,
      transaction_type: transactionType,
      description: description.trim() || null,
      frequency,
      start_date: startDate,
      end_date: endDate || null,
      category_id: Number(categoryId),
    };

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/recurring/${editing.id}`, payload);
        toast.success("Recurring schedule updated.");
      } else {
        await api.post("/recurring/", payload);
        toast.success("Recurring schedule created.");
      }
      setShowForm(false);
      invalidateData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Could not save recurring schedule."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (record: RecurringTransaction) => {
    setBusyId(record.id);
    try {
      await api.patch(`/recurring/${record.id}/status`, {
        is_active: !record.is_active,
      });
      toast.success(
        record.is_active ? "Schedule paused." : "Schedule resumed."
      );
      await loadRecords();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update schedule status."));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/recurring/${deleteTarget.id}`);
      toast.success("Schedule deleted.");
      setDeleteTarget(null);
      invalidateData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not delete schedule."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleProcessDue = async () => {
    setConfirmProcess(false);
    setProcessing(true);
    try {
      const res = await api.post("/recurring/process-due");
      toast.success(
        `${res.data.generated_count} transaction(s) generated from due schedules.`
      );
      invalidateData();
    } catch (err) {
      toast.error(
        getErrorMessage(err, "Could not process due transactions.")
      );
    } finally {
      setProcessing(false);
    }
  };

  const activeCount = records.filter((r) => r.is_active).length;
  const pausedCount = records.length - activeCount;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Recurring Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Automate rent, salaries, subscriptions, and regular bills.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmProcess(true)}
            disabled={processing || loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={processing ? "animate-spin" : ""} />
            {processing ? "Processing..." : "Process Due"}
          </button>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
          >
            <Plus size={16} />
            Add Schedule
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadRecords}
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
            Total Schedules
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
            {loading ? "—" : records.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Active
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-emerald-600">
            {loading ? "—" : activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Paused
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-amber-600">
            {loading ? "—" : pausedCount}
          </p>
        </div>
      </div>

      {/* LIST */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
          <h2 className="font-bold text-slate-900">Your Schedules</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Schedules run automatically each day or on demand with Process Due.
          </p>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse p-5">
                <div className="h-4 w-44 rounded bg-slate-200" />
                <div className="mt-2.5 h-3 w-64 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Repeat className="mx-auto text-slate-300" size={40} />
            <h3 className="mt-4 font-bold text-slate-800">
              No recurring schedules yet
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Add monthly rent, subscriptions, or salary to automate tracking.
            </p>
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus size={16} />
              Add your first schedule
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {records.map((record) => {
              const isIncome = record.transaction_type === "income";
              const isBusy = busyId === record.id;

              return (
                <div
                  key={record.id}
                  className="flex flex-col justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/70 md:flex-row md:items-center sm:px-6"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <div
                      className={`mt-0.5 rounded-xl p-2.5 ${
                        isIncome
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-blue-50 text-blue-600"
                      }`}
                    >
                      <Repeat size={19} />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-slate-900">
                          {record.title}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            record.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {record.is_active ? "Active" : "Paused"}
                        </span>
                      </div>

                      <p className="mt-0.5 text-xs text-slate-500">
                        {getCategoryName(record.category_id)} ·{" "}
                        <span className="capitalize">{record.frequency}</span>
                      </p>

                      {record.description && (
                        <p className="mt-1 text-xs text-slate-500">
                          {record.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={13} />
                          Starts {formatDate(record.start_date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />
                          Next due {formatDate(record.next_due_date)}
                        </span>
                        {record.end_date && (
                          <span>Ends {formatDate(record.end_date)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 md:justify-end">
                    <p
                      className={`tabular-nums text-base font-extrabold ${
                        isIncome ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {isIncome ? "+" : "-"}
                      {formatCurrency(record.amount_paise)}
                    </p>

                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(record)}
                        disabled={isBusy}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-blue-600 disabled:opacity-50"
                        title="Edit schedule"
                        aria-label="Edit schedule"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(record)}
                        disabled={isBusy}
                        className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                        title={record.is_active ? "Pause" : "Resume"}
                        aria-label={record.is_active ? "Pause" : "Resume"}
                      >
                        {isBusy ? (
                          <RefreshCw size={15} className="animate-spin" />
                        ) : record.is_active ? (
                          <Pause size={15} />
                        ) : (
                          <Play size={15} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(record)}
                        disabled={isBusy}
                        className="rounded-lg border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                        title="Delete schedule"
                        aria-label="Delete schedule"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT MODAL */}
      <Modal
        open={showForm}
        onClose={() => setShowForm(false)}
        title={editing ? "Edit Recurring Schedule" : "Create Recurring Schedule"}
        subtitle="Set the amount, category, and repeat interval."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-100 p-1">
            {(["expense", "income"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTransactionType(t);
                  setCategoryId("");
                }}
                className={`rounded-lg py-2 text-sm font-semibold capitalize transition ${
                  transactionType === t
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="rec-title"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Title
              </label>
              <input
                id="rec-title"
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monthly Rent"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="rec-amount"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Amount (₹)
              </label>
              <input
                id="rec-amount"
                required
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="tabular-nums w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="rec-cat"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="rec-cat"
                required
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="">Select category</option>
                {filteredCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-freq"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Frequency
              </label>
              <select
                id="rec-freq"
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as FrequencyType)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              >
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-start"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Start Date
              </label>
              <input
                id="rec-start"
                required
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="rec-end"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                End Date <span className="text-slate-400">(optional)</span>
              </label>
              <input
                id="rec-end"
                type="date"
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-desc"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="rec-desc"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional note"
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
              disabled={saving || filteredCategories.length === 0}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Schedule"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={confirmProcess}
        title="Process due schedules?"
        message="This will immediately generate transactions for any active recurring schedules whose next due date is today or earlier."
        confirmLabel="Process Now"
        onConfirm={handleProcessDue}
        onCancel={() => setConfirmProcess(false)}
      />

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete recurring schedule?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? Past transactions already generated from this schedule will be kept.`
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
