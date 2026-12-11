import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Clock } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const EMPTY = ["", "", "", "", "", ""];
const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function VerifyOtp() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [digits, setDigits] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const refs = useRef([]);

  // የማብቂያ እና የResend ጊዜ
  const [timing, setTiming] = useState(() => {
    const sentAt = state?.sentAt ?? Date.now();
    return {
      expiresAt: sentAt + (state?.expiresIn ?? 300) * 1000,
      resendAt: sentAt + (state?.resendAfter ?? 60) * 1000,
    };
  });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!state?.email) return <Navigate to="/forgot-password" replace />;

  const secondsLeft = Math.max(0, Math.ceil((timing.expiresAt - now) / 1000));
  const resendIn = Math.max(0, Math.ceil((timing.resendAt - now) / 1000));
  const expired = secondsLeft === 0;

  const handleChange = (i, value) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...digits];
    next[i] = value;
    setDigits(next);
    if (value && i < 5) refs.current[i + 1].focus();
  };

  const handleKeyDown = (i, e) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1].focus();
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!text) return;
    e.preventDefault();
    const next = [...EMPTY];
    text.split("").forEach((c, idx) => (next[idx] = c));
    setDigits(next);
    refs.current[Math.min(text.length, 5)].focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (expired) return toast.error("Code expired. Please request a new one.");
    const otp = digits.join("");
    if (otp.length !== 6) return toast.error("Enter the 6-digit code");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-otp", { email: state.email, otp });
      navigate("/reset-password", { state: { resetToken: data.resetToken } });
    } catch (err) {
      toast.error(err.response?.data?.message || "Something went wrong");
      setDigits(EMPTY);
      refs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    try {
      const { data } = await api.post("/auth/request-otp", { email: state.email });
      const sentAt = Date.now();
      setTiming({
        expiresAt: sentAt + data.expiresIn * 1000,
        resendAt: sentAt + data.resendAfter * 1000,
      });
      setDigits(EMPTY);
      refs.current[0]?.focus();
      toast.success("A new code has been sent.");
    } catch {
      toast.error("Could not resend code");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 space-y-6 text-center"
      >
        <h1 className="text-3xl font-bold text-slate-900">Verification Code</h1>
        <p className="text-slate-500">
          We sent a 6-digit code to <span className="font-medium">{state.email}</span>
        </p>

        <div className="flex justify-center gap-2" onPaste={handlePaste}>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (refs.current[i] = el)}
              value={d}
              inputMode="numeric"
              maxLength={1}
              disabled={expired}
              autoFocus={i === 0}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className="w-12 h-14 text-center text-2xl font-bold bg-slate-50 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 disabled:opacity-50"
            />
          ))}
        </div>

        {/* ቆጣሪ */}
        <div
          className={`flex items-center justify-center gap-2 text-sm font-medium ${
            expired ? "text-red-600" : secondsLeft <= 60 ? "text-orange-600" : "text-slate-600"
          }`}
        >
          <Clock size={16} />
          {expired ? "Code expired" : `Code expires in ${fmt(secondsLeft)}`}
        </div>

        <button
          type="submit"
          disabled={loading || expired}
          className="w-full bg-slate-900 hover:bg-black text-white font-semibold py-3 rounded-xl disabled:opacity-50"
        >
          {loading ? "Verifying..." : "Verify Account"}
        </button>

        <button
          type="button"
          onClick={resend}
          disabled={resendIn > 0}
          className="text-sm text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline"
        >
          {resendIn > 0 ? `Resend code in ${resendIn}s` : "Resend code"}
        </button>
      </form>
    </div>
  );
}