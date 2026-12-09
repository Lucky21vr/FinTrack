
import { useEffect, useState } from "react";
import {
  User,
  Mail,
  ShieldCheck,
  LogOut,
  Wallet,
  CalendarDays,
  LockKeyhole,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "./api";

interface UserProfile {
  id: number;
  name: string;
  email: string;
}

function Settings() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const response = await api.get("/auth/me");
        setProfile(response.data);
      } catch (err: any) {
        setError(
          err.response?.data?.detail ||
            "Unable to load your account information."
        );
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const handleLogout = () => {
    const confirmed = window.confirm(
      "Are you sure you want to log out of FinTrack?"
    );

    if (!confirmed) return;

    localStorage.removeItem("fintrack_token");
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your account and security preferences.
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
                <User size={22} />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Account Profile</h2>
                <p className="text-sm text-slate-500">
                  Your registered FinTrack account.
                </p>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="p-8 text-center text-slate-500">
              Loading account details...
            </div>
          ) : profile ? (
            <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-sm text-slate-500">Full Name</p>
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
                  <User size={18} className="text-slate-400" />
                  <span className="font-medium text-slate-800">
                    {profile.name}
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm text-slate-500">Email Address</p>
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
                  <Mail size={18} className="text-slate-400" />
                  <span className="break-all font-medium text-slate-800">
                    {profile.email}
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm text-slate-500">Account ID</p>
                <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-4">
                  <ShieldCheck size={18} className="text-slate-400" />
                  <span className="font-medium text-slate-800">
                    #{profile.id}
                  </span>
                </div>
              </div>

              <div>
                <p className="mb-2 text-sm text-slate-500">Account Status</p>
                <div className="flex items-center gap-3 rounded-lg bg-green-50 p-4">
                  <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
                  <span className="font-medium text-green-700">
                    Authenticated
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-500">
              Profile information is unavailable.
            </div>
          )}
        </div>

        <div className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-green-100 p-3 text-green-600">
                <LockKeyhole size={22} />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Security</h2>
                <p className="text-sm text-slate-500">
                  Information about your account protection.
                </p>
              </div>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            <div className="flex items-center gap-4 p-5">
              <ShieldCheck className="text-green-600" size={21} />
              <div>
                <p className="font-medium text-slate-800">
                  Password Protection
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Your password is stored as a secure hash on the backend.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 p-5">
              <LockKeyhole className="text-blue-600" size={21} />
              <div>
                <p className="font-medium text-slate-800">
                  Authentication
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  FinTrack uses token-based authentication for protected APIs.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-100 p-3 text-blue-600">
              <Wallet size={22} />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Application</h2>
              <p className="text-sm text-slate-500">
                Personal Finance Management Platform
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <CalendarDays size={17} />
              <span>FinTrack Version 1.0.0</span>
            </div>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              Beta
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-red-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-bold text-slate-900">Logout</h2>
              <p className="mt-1 text-sm text-slate-500">
                Sign out of your FinTrack account on this browser.
              </p>
            </div>

            <button
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              <LogOut size={17} />
              Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Settings;
