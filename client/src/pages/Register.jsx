import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus, User, AtSign, Lock, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import Field from "../components/Field";

export default function Register() {
  const [form, setForm] = useState({ fullName: "", email: "", password: "", confirm: "" });
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) return toast.error("Passwords do not match");
    setLoading(true);
    try {
      await api.post("/auth/register", {
        fullName: form.fullName,
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      toast.success("Account created. Please sign in.");
      navigate("/login", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-white to-blue-50">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-4"
      >
        <div className="flex justify-center">
          <div className="bg-blue-700 text-white p-3 rounded-xl">
            <UserPlus size={26} />
          </div>
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">Create Account</h1>
          <p className="text-slate-500 text-sm mt-1">Sign up to get started with your account</p>
        </div>

        <Field label="Full Name" icon={User} required value={form.fullName}
          onChange={set("fullName")} placeholder="Enter your full name" />
        <Field label="Gmail Address" icon={AtSign} type="email" required
          pattern="[^@\s]+@[Gg][Mm][Aa][Ii][Ll]\.com"
          title="Use an existing Gmail address that you can access"
          autoComplete="email" value={form.email}
          onChange={set("email")} placeholder="you@gmail.com" />
        <Field label="Password" icon={Lock} type="password" required minLength={8}
          autoComplete="new-password" value={form.password}
          onChange={set("password")} placeholder="At least 8 characters" />
        <Field label="Confirm Password" icon={ShieldCheck} type="password" required
          value={form.confirm} onChange={set("confirm")} placeholder="Confirm your password" />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-2.5 rounded-lg disabled:opacity-60"
        >
          {loading ? "Creating..." : "Create Account"}
        </button>

        <p className="text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-600 font-semibold">Sign in</Link>
        </p>
      </form>
    </div>
  );
}