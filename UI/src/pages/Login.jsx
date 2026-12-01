import { CalendarCheck, CreditCard, GraduationCap, LineChart, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { errorMessage } from "../api/axios";
import { HOME_BY_ROLE } from "../components/navigation";
import { Alert, Field } from "../components/ui";
import { useAuth } from "../context/AuthContext";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login, token, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  if (token && user) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const loggedIn = await login(username.trim(), password);
      navigate(HOME_BY_ROLE[loggedIn.role] || "/", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Login failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-hero">
        <div className="sidebar-brand" style={{ border: "none", padding: 0 }}>
          <div className="logo">
            <GraduationCap size={19} />
          </div>
          <span>
            SchoolDesk
            <small>School Management</small>
          </span>
        </div>
        <div>
          <h2>One place for students, teachers and the school office.</h2>
          <ul>
            <li><CalendarCheck size={18} /> Attendance, timetables and assignments</li>
            <li><LineChart size={18} /> Exam marks, report cards and results</li>
            <li><CreditCard size={18} /> Fee structures and online fee payment</li>
            <li><ShieldCheck size={18} /> Separate portals for admin, teachers and students</li>
          </ul>
        </div>
        <small style={{ color: "var(--sidebar-muted)" }}>© {new Date().getFullYear()} SchoolDesk</small>
      </div>

      <div className="login-form-wrap">
        <form className="login-card" onSubmit={handleSubmit}>
          <div>
            <h1>Welcome back</h1>
            <p className="muted" style={{ margin: "4px 0 0" }}>
              Sign in with your school username and password.
            </p>
          </div>

          {params.get("expired") && <Alert type="info">Your session expired. Please sign in again.</Alert>}
          <Alert>{error}</Alert>

          <Field label="Username">
            <input value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus autoComplete="username" />
          </Field>
          <Field label="Password">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          </Field>

          <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: "10px 16px" }}>
            {loading ? "Signing in..." : "Sign in"}
          </button>
          <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
            Students sign in with their admission number, teachers with their employee number.
          </p>
        </form>
      </div>
    </div>
  );
}

export default Login;
