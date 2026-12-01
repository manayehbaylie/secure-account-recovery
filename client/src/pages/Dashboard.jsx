import { Navigate, useNavigate } from "react-router-dom";

export default function Dashboard() {
  const navigate = useNavigate();
  const token = sessionStorage.getItem("token");
  const user = JSON.parse(sessionStorage.getItem("user") || "null");

  if (!token || !user) return <Navigate to="/login" replace />;

  const logout = () => {
    sessionStorage.clear();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-800">Welcome, {user.fullName}!</h1>
        <p className="text-slate-500">{user.email}</p>
        <button onClick={logout} className="bg-slate-900 text-white px-6 py-2 rounded-lg">
          Log out
        </button>
      </div>
    </div>
  );
}