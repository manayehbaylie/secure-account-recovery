import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function Field({ label, icon: Icon, type = "text", ...props }) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-1.5">{label}</label>
      )}
      <div className="relative">
        {Icon && <Icon className="absolute left-3 top-3 text-slate-400" size={18} />}
        <input
          {...props}
          type={isPassword && show ? "text" : type}
          className={`w-full border border-slate-300 rounded-lg py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
            Icon ? "pl-10" : "pl-3"
          } ${isPassword ? "pr-10" : "pr-3"}`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
            tabIndex={-1}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </div>
    </div>
  );
}