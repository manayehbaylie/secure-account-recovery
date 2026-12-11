import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import Field from "../components/Field";

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState({ email: "", password: "", form: "" });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({ email: "", password: "", form: "" });

    const normalizedEmail = email.trim();
    if (!EMAIL_FORMAT.test(normalizedEmail)) {
      setErrors({ email: "Incorrect email", password: "", form: "" });
      return;
    }
    if (!password) {
      setErrors({ email: "", password: "Password is required", form: "" });
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post("/auth/login", { email: normalizedEmail, password });
      sessionStorage.setItem("token", data.token);
      sessionStorage.setItem("user", JSON.stringify(data.user));
      navigate("/dashboard");
    } catch (err) {
      const message = err.response?.status === 401
        ? "Email or password is incorrect. Check your details or reset your password."
        : "Something went wrong, try again";
      setErrors({ email: "", password: "", form: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-100">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-md bg-white rounded-xl shadow-lg p-8 space-y-5"
      >
        <h1 className="text-2xl font-semibold text-slate-900">Sign in to your account</h1>

        <div>
          <Field label="Email" type="email" required value={email}
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "login-email-error" : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((current) => ({ ...current, email: "", form: "" }));
            }} />
          {errors.email && <p id="login-email-error" role="alert" className="mt-1 text-sm text-red-600">{errors.email}</p>}
        </div>

        <div>
          <div className="flex justify-between mb-1.5">
            <label className="text-sm font-medium text-slate-700">Password</label>
            <Link to="/forgot-password" className="text-sm text-blue-600 hover:underline">
              Forgot your password?
            </Link>
          </div>
          <Field type="password" required value={password}
            aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "login-password-error" : undefined}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((current) => ({ ...current, password: "", form: "" }));
            }} />
          {errors.password && <p id="login-password-error" role="alert" className="mt-1 text-sm text-red-600">{errors.password}</p>}
        </div>

        {errors.form && <p role="alert" className="text-sm text-red-600">{errors.form}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>

        <p className="text-center text-sm text-slate-500">
          No account?{" "}
          <Link to="/register" className="text-blue-600 font-semibold">Create one</Link>
        </p>
      </form>
    </div>
  );
}