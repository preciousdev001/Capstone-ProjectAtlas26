import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorMessage } from "../components/Status";

export default function Register() {
  const { register, isAuthed } = useAuth();
  const navigate = useNavigate();

  // one object for all fields
  const [form, setForm] = useState({
    user_name: "",
    user_email: "",
    password: "",
    user_is_business: false,
  });

  // servers msgs
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (isAuthed) return <Navigate to="/dashboard" replace />;

  function handleChange(e) {
    const value =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.password.length < 8)
      return setError("Password must be at least 8 characters");
    setLoading(true);
    try {
      await register(form);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      // unaccounted for error ex. username taken
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <form onSubmit={handleSubmit}>
      <h1>Register</h1>
      <ErrorMessage message={error} />
      <label>
        Username
        <input
          name="user_name"
          value={form.user_name}
          onChange={handleChange}
          required
          maxLength={50}
          autoComplete="username"
        />
      </label>
      <label>
        Email
        <input
          name="user_email"
          type="email"
          value={form.user_email}
          onChange={handleChange}
          required
          autoComplete="email"
        />
      </label>
      <label>
        Password (8+ characters)
        <input
          name="password"
          type="password"
          value={form.password}
          onChange={handleChange}
          required
          autoComplete="new-password"
        />
      </label>
      <label>
        {/* backend is_bus boolean */}
        <input
          name="user_is_business"
          type="checkbox"
          checked={form.user_is_business}
          onChange={handleChange}
        />
        This is a business account
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Creating..." : "Create account"}
      </button>
      <p>
        Already registered? <Link to="/login">Log In</Link>
      </p>
    </form>
  );
}
