import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Mail,
  ShieldCheck,
  LogOut,
  LockKeyhole,
  CalendarDays,
  Trash2,
  Save,
} from "lucide-react";
import api from "./api";
import Modal from "./components/Modal";
import ConfirmModal from "./components/ConfirmModal";
import { useAuth } from "./context/AuthContext";
import { useToast } from "./context/ToastContext";
import { formatDate, getErrorMessage, getInitials } from "./utils/format";

export default function Settings() {
  const navigate = useNavigate();
  const { user, setUser, logout, refreshUser, loadingUser } = useAuth();
  const toast = useToast();

  // Edit profile
  const [name, setName] = useState(user?.name || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  // Logout & delete account
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  useEffect(() => {
    if (!user) refreshUser();
  }, [user, refreshUser]);

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await api.put("/auth/me", { name: trimmed });
      setUser(res.data);
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Unable to update profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPasswordError("");

    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await api.post("/auth/change-password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      toast.success("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setPasswordError(getErrorMessage(err, "Unable to change password."));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setDeleteError("");
    setDeleting(true);
    try {
      await api.delete("/auth/me", { data: { password: deletePassword } });
      toast.success("Your account has been permanently deleted.");
      setDeleteModalOpen(false);
      logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setDeleteError(getErrorMessage(err, "Unable to delete account."));
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = () => {
    setConfirmLogout(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-in-up">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Manage your profile, password, and account security.
        </p>
      </div>

      {/* PROFILE */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex items-center gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-base font-bold text-white">
            {getInitials(user?.name)}
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Account Profile</h2>
            <p className="text-xs text-slate-500">
              {loadingUser
                ? "Loading profile..."
                : user?.created_at
                  ? `Member since ${formatDate(user.created_at)}`
                  : "Your FinTrack account"}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="set-name"
                className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700"
              >
                <User size={15} className="text-slate-400" />
                Full Name
              </label>
              <input
                id="set-name"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-700">
                <Mail size={15} className="text-slate-400" />
                Email Address
              </label>
              <div className="flex items-center rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600">
                {user?.email || "—"}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-600" />
                Account #{user?.id ?? "—"}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={14} className="text-slate-400" />
                FinTrack v1.1.0
              </span>
            </div>

            <button
              type="submit"
              disabled={savingProfile || !user || name.trim() === user.name}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save size={15} />
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </section>

      {/* PASSWORD */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-5">
          <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
            <LockKeyhole size={19} />
          </div>
          <div>
            <h2 className="font-bold text-slate-900">Change Password</h2>
            <p className="text-xs text-slate-500">
              Protected with Argon2 password hashing.
            </p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="pw-current"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Current Password
              </label>
              <input
                id="pw-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="pw-new"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                New Password
              </label>
              <input
                id="pw-new"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="pw-confirm"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Confirm New Password
              </label>
              <input
                id="pw-confirm"
                type="password"
                required
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {passwordError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {passwordError}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingPassword}
              className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>

      {/* SESSION & DANGER ZONE */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div>
            <h2 className="font-bold text-slate-900">Sign Out</h2>
            <p className="mt-1 text-sm text-slate-500">
              Log out of your FinTrack session on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmLogout(true)}
            className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut size={16} />
            Log Out
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-rose-200 bg-rose-50/40 p-6">
          <div>
            <h2 className="font-bold text-rose-900">Delete Account</h2>
            <p className="mt-1 text-sm text-rose-700/80">
              Permanently delete your account, categories, transactions, budgets,
              and schedules.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeletePassword("");
              setDeleteError("");
              setDeleteModalOpen(true);
            }}
            className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700"
          >
            <Trash2 size={16} />
            Delete Account
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmLogout}
        title="Log out of FinTrack?"
        message="You will need to sign in again to access your dashboard."
        confirmLabel="Log out"
        destructive
        onConfirm={handleLogout}
        onCancel={() => setConfirmLogout(false)}
      />

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete your account?"
        subtitle="This action cannot be undone. Enter your password to confirm."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <input
            type="password"
            required
            placeholder="Enter your password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-100"
          />
          {deleteError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {deleteError}
            </div>
          )}
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Permanently Delete"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
