import { Link } from "react-router-dom";
import { Check } from "lucide-react";

export default function ResetSuccess() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 text-center space-y-4">
        <div className="flex justify-center">
          <div className="bg-green-700 text-white rounded-full p-3">
            <Check size={30} />
          </div>
        </div>
        <h1 className="text-2xl font-bold text-green-700">Password Reset Successful</h1>
        <p className="text-slate-500">
          Your password has been updated successfully. You can now log in with your new credentials.
        </p>
        <Link
          to="/login"
          className="block w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg"
        >
          Login
        </Link>
      </div>
    </div>
  );
}