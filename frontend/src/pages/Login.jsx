import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorMessage } from "../components/Status";

export default function Login() {
  const { login, isAuthed } = useAuth();
  // redirects
  const navigate = useNavigate();
  const location = useLocation();

  // controlled inouts
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  //   servers
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // after login - original intended route or dash
  const dest = location.state?.from?.pathname || "/dashboard";

  if (isAuthed) return <Navigate to={dest} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate(dest, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={handleSubmit}>
      <h1>Log In</h1>
      <ErrorMessage message={error} />
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
        />
      </label>
      <label>
        Password
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Logging in..." : "Log In"}
      </button>
      <p>
        No account? <Link to="/register">Create One Now!</Link>
      </p>
    </form>
  );
}
