import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../api";
import Field from "../components/Field";

export default function ResetPassword() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  if (!state?.resetToken) return <Navigate to="/forgot-password" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return toast.error("Passwords do not match");
    setLoading(true);
    try {
      await api.post("/auth/reset-password", {
        resetToken: state.resetToken,
        newPassword: password,
      });
      navigate("/reset-success", { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-700">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-8 space-y-5"
      >
        <h1 className="text-xl font-semibold text-center text-slate-700">Reset password</h1>

        <Field label="Your new password" type="password" required value={password}
          onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
        <Field label="Confirm password" type="password" required value={confirm}
          onChange={(e) => setConfirm(e.target.value)} placeholder="Confirm Password" />

        <p className="text-xs text-slate-500">
          At least 8 characters with an uppercase letter, a lowercase letter and a number.
        </p>

        <div className="flex justify-center">
          <button
            type="submit"
            disabled={loading}
            className="bg-teal-400 hover:bg-teal-500 text-white font-bold px-10 py-2.5 rounded-full disabled:opacity-60"
          >
            {loading ? "..." : "RESET"}
          </button>
        </div>
      </form>
    </div>
  );
}