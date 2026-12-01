import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, Zap } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import Field from "../components/Field";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/request-otp", { email });
      toast.success("If the account exists, a code has been sent.");
      navigate("/verify-otp", {
        state: {
          email,
          sentAt: Date.now(),
          expiresIn: data.expiresIn,
          resendAfter: data.resendAfter,
        },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-xl border border-green-100 shadow-sm p-8 space-y-5"
      >
        <div className="flex justify-center text-orange-500">
          <Zap size={32} />
        </div>
        <h1 className="text-2xl font-bold text-center text-slate-800">Forgot Password?</h1>

        <Field label="Email Address" icon={Mail} type="email" required value={email}
          onChange={(e) => setEmail(e.target.value)} placeholder="Enter your email" />

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-neutral-800 hover:bg-black text-white font-medium py-2.5 rounded-lg disabled:opacity-60"
        >
          {loading ? "Sending..." : "Reset Password"}
        </button>

        <p className="text-center">
          <Link to="/login" className="text-blue-600 text-sm hover:underline">Back to Login</Link>
        </p>
      </form>
    </div>
  );
}