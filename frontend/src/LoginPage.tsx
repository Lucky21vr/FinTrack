
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "./api";
import { Wallet, Eye, EyeOff } from "lucide-react";

type AuthMode = "login" | "signup";

function Login() {
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (newMode: AuthMode) => {
    setMode(newMode);
    setError("");
    setSuccess("");
    setPassword("");
  };

  const getErrorMessage = (err: any, fallback: string) => {
    const detail = err.response?.data?.detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail)) {
      return detail.map((item: any) => item.msg).join(", ");
    }

    return fallback;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "signup") {
        await api.post("/auth/register", {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
        });

        setSuccess("Account created successfully! Please log in.");

        setMode("login");
        setName("");
        setPassword("");
      } else {
        const response = await api.post("/auth/login", {
          email: email.trim().toLowerCase(),
          password,
        });

        localStorage.setItem(
          "fintrack_token",
          response.data.access_token
        );

        navigate("/", { replace: true });
      }
    } catch (err: any) {
      setError(
        getErrorMessage(
          err,
          mode === "signup"
            ? "Registration failed. Please try again."
            : "Login failed. Check your email and password."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8">

        {/* LOGO AND HEADING */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600 text-white shadow-lg shadow-blue-200">
            <Wallet size={28} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900">
            FinTrack
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Manage your money. Make smarter decisions.
          </p>
        </div>

        {/* LOGIN / SIGNUP TABS */}
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => switchMode("login")}
            className={`rounded-md py-2.5 text-sm font-semibold transition ${
              mode === "login"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Login
          </button>

          <button
            type="button"
            onClick={() => switchMode("signup")}
            className={`rounded-md py-2.5 text-sm font-semibold transition ${
              mode === "signup"
                ? "bg-white text-blue-600 shadow-sm"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* FORM HEADING */}
        <div className="mb-6">
          <h2 className="text-xl font-bold text-slate-900">
            {mode === "login" ? "Welcome back!" : "Create your account"}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {mode === "login"
              ? "Sign in to continue to your FinTrack dashboard."
              : "Join FinTrack and start managing your finances."}
          </p>
        </div>

        {/* FORM */}
        <form onSubmit={handleSubmit} className="space-y-5">

          {mode === "signup" && (
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Full Name
              </label>

              <input
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Email Address
            </label>

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700">
              Password
            </label>

            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={mode === "signup" ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  mode === "signup"
                    ? "Create a password (minimum 8 characters)"
                    : "Enter your password"
                }
                className="w-full rounded-lg border border-slate-300 px-4 py-3 pr-12 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {mode === "signup" && (
              <p className="mt-2 text-xs text-slate-400">
                Password must contain at least 8 characters.
              </p>
            )}
          </div>

          {/* ERROR MESSAGE */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}
          {success && (
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
            >
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-blue-600 py-3 font-semibold text-white shadow-md shadow-blue-100 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading
              ? mode === "login"
                ? "Signing in..."
                : "Creating account..."
              : mode === "login"
                ? "Login"
                : "Create Account"}
          </button>
        </form>

        {/* MODE SWITCH */}
        <p className="mt-6 text-center text-sm text-slate-500">
          {mode === "login" ? "New to FinTrack?" : "Already have an account?"}

          <button
            type="button"
            onClick={() =>
              switchMode(mode === "login" ? "signup" : "login")
            }
            className="ml-1 font-semibold text-blue-600 hover:text-blue-700"
          >
            {mode === "login" ? "Create an account" : "Login"}
          </button>
        </p>

        <p className="mt-6 text-center text-xs text-slate-400">
          Your finances, organized in one place.
        </p>
      </div>
    </div>
  );
}

export default Login;
