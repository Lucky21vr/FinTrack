import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Tags,
  Wallet,
  Repeat,
  ChartNoAxesCombined,
  Settings,
  Menu,
  X,
  LogOut,
} from "lucide-react";
import DashboardActions from "../DashboardActions";
import ConfirmModal from "./ConfirmModal";
import { useAuth } from "../context/AuthContext";
import { getInitials } from "../utils/format";

const navigation = [
  { label: "Dashboard", icon: LayoutDashboard, to: "/", end: true },
  { label: "Transactions", icon: ArrowLeftRight, to: "/transactions" },
  { label: "Categories", icon: Tags, to: "/categories" },
  { label: "Budgets", icon: Wallet, to: "/budgets" },
  { label: "Recurring", icon: Repeat, to: "/recurring" },
  { label: "Analytics", icon: ChartNoAxesCombined, to: "/analytics" },
  { label: "Settings", icon: Settings, to: "/settings" },
];

const routeMeta: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Dashboard",
    subtitle: "Your financial overview at a glance",
  },
  "/transactions": {
    title: "Transactions",
    subtitle: "Record, filter, import & export income and expenses",
  },
  "/categories": {
    title: "Categories",
    subtitle: "Organize your income and expense groups",
  },
  "/budgets": {
    title: "Budgets",
    subtitle: "Plan monthly spending limits and track progress",
  },
  "/recurring": {
    title: "Recurring",
    subtitle: "Automate regular income and bills",
  },
  "/analytics": {
    title: "Analytics",
    subtitle: "Visualize cash flow and spending trends",
  },
  "/settings": {
    title: "Settings",
    subtitle: "Account profile, password, and security",
  },
};

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const meta = routeMeta[location.pathname] || {
    title: "FinTrack",
    subtitle: "Personal Finance",
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  const handleConfirmLogout = () => {
    setConfirmLogout(false);
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200/80 bg-white shadow-xl transition-transform duration-300 ease-in-out lg:w-64 lg:translate-x-0 lg:shadow-none ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-[72px] shrink-0 items-center justify-between border-b border-slate-100 px-5">
          <NavLink to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-200">
              <Wallet size={20} />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                FinTrack
              </h1>
              <p className="text-[11px] font-medium text-slate-400">
                Personal Finance
              </p>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-6">
          <p className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-blue-50 text-blue-700 shadow-xs ring-1 ring-blue-100"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      size={18}
                      className={
                        isActive
                          ? "text-blue-600"
                          : "text-slate-400 group-hover:text-slate-700"
                      }
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* USER PROFILE CARD */}
        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-xs font-bold text-white">
              {getInitials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user?.name || "Account"}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {user?.email || "Signed in"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmLogout(true)}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-600"
              title="Log out"
              aria-label="Log out"
            >
              <LogOut size={16} />
            </button>
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            FinTrack v1.1
          </p>
        </div>
      </aside>

      {/* MAIN SHELL */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu size={21} />
            </button>

            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                {meta.title}
              </h2>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <DashboardActions />
        </header>

        <main className="mx-auto max-w-7xl p-4 sm:p-6 md:p-8">
          <Outlet />
        </main>
      </div>

      <ConfirmModal
        open={confirmLogout}
        title="Log out of FinTrack?"
        message="You will need to sign in again to access your dashboard and transactions."
        confirmLabel="Log out"
        destructive
        onConfirm={handleConfirmLogout}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
}
