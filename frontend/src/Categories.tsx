import { useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Tags,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
} from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import ConfirmModal from "./components/ConfirmModal";
import { useData } from "./context/DataContext";
import { useToast } from "./context/ToastContext";
import type { Category, TransactionType } from "./types";
import { getErrorMessage } from "./utils/format";

export default function Categories() {
  const { categories, loadingCategories, invalidateData, refreshCategories } =
    useData();
  const toast = useToast();

  const [filter, setFilter] = useState<"all" | TransactionType>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);

  const [name, setName] = useState("");
  const [categoryType, setCategoryType] = useState<TransactionType>("expense");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [formError, setFormError] = useState("");

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.category_type === "expense"),
    [categories]
  );
  const incomeCategories = useMemo(
    () => categories.filter((c) => c.category_type === "income"),
    [categories]
  );

  const visibleCategories = useMemo(() => {
    if (filter === "all") return categories;
    return categories.filter((c) => c.category_type === filter);
  }, [categories, filter]);

  const openCreate = (defaultType: TransactionType = "expense") => {
    setEditing(null);
    setName("");
    setCategoryType(defaultType);
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (category: Category) => {
    setEditing(category);
    setName(category.name);
    setCategoryType(category.category_type);
    setFormError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError("");

    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setFormError("Category name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/categories/${editing.id}`, {
          name: trimmed,
          category_type: categoryType,
        });
        toast.success("Category updated.");
      } else {
        await api.post("/categories/", {
          name: trimmed,
          category_type: categoryType,
        });
        toast.success("Category created.");
      }
      setModalOpen(false);
      invalidateData();
    } catch (err) {
      setFormError(getErrorMessage(err, "Unable to save category."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/categories/${deleteTarget.id}`);
      toast.success(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
      invalidateData();
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to delete category."));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const editingIsInUse = editing
    ? (editing.transaction_count || 0) > 0 ||
      (editing.budget_count || 0) > 0 ||
      (editing.recurring_count || 0) > 0
    : false;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Categories
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Organize transactions, budgets, and recurring schedules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={refreshCategories}
            disabled={loadingCategories}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
            title="Refresh categories"
            aria-label="Refresh categories"
          >
            <RefreshCw
              size={17}
              className={loadingCategories ? "animate-spin" : ""}
            />
          </button>
          <button
            type="button"
            onClick={() => openCreate("expense")}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus size={17} />
            New Category
          </button>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Categories
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-slate-900">
            {categories.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Expense Categories
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-rose-600">
            {expenseCategories.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Income Categories
          </p>
          <p className="tabular-nums mt-3 text-2xl font-extrabold text-emerald-600">
            {incomeCategories.length}
          </p>
        </div>
      </div>

      {/* FILTER TABS */}
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
        {(["all", "expense", "income"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
              filter === tab
                ? "bg-blue-600 text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* CATEGORY GRID */}
      {loadingCategories && categories.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : visibleCategories.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
          <Tags size={38} className="mx-auto text-slate-300" />
          <h3 className="mt-4 font-bold text-slate-800">No categories found</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create a category to start organizing your finances.
          </p>
          <button
            type="button"
            onClick={() =>
              openCreate(filter === "income" ? "income" : "expense")
            }
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus size={16} />
            Create Category
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCategories.map((cat) => {
            const isIncome = cat.category_type === "income";
            const txCount = cat.transaction_count || 0;
            const budgetCount = cat.budget_count || 0;
            const recCount = cat.recurring_count || 0;
            const blockedFromDelete = txCount > 0 || recCount > 0;

            return (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:border-slate-300"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isIncome
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownLeft size={18} />
                      ) : (
                        <ArrowUpRight size={18} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate font-bold text-slate-900">
                        {cat.name}
                      </h3>
                      <span
                        className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                          isIncome
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {cat.category_type}
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-blue-600"
                      title="Edit category"
                      aria-label={`Edit ${cat.name}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(cat)}
                      disabled={blockedFromDelete}
                      className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
                      title={
                        blockedFromDelete
                          ? "Cannot delete category in use by transactions or schedules"
                          : "Delete category"
                      }
                      aria-label={`Delete ${cat.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                  <span className="rounded-lg bg-slate-50 px-2 py-1">
                    {txCount} tx
                  </span>
                  {!isIncome && (
                    <span className="rounded-lg bg-slate-50 px-2 py-1">
                      {budgetCount} budget{budgetCount === 1 ? "" : "s"}
                    </span>
                  )}
                  <span className="rounded-lg bg-slate-50 px-2 py-1">
                    {recCount} recurring
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE / EDIT MODAL */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Category" : "Create Category"}
        subtitle="Use clear names to keep your analytics meaningful."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label
              htmlFor="cat-name"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Category Name
            </label>
            <input
              id="cat-name"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Dining Out, Freelance"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              Type
            </label>
            <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-100 p-1">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={editingIsInUse}
                  onClick={() => setCategoryType(t)}
                  className={`rounded-lg py-2 text-sm font-semibold capitalize transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    categoryType === t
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
            {editingIsInUse && (
              <p className="mt-1.5 text-xs text-slate-400">
                Type cannot be changed while this category is linked to
                existing records.
              </p>
            )}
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
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Create"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={!!deleteTarget}
        title="Delete category?"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? Any monthly budgets linked solely to this category will also be removed.`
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
