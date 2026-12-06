import { useState } from "react";
import { apiFetch } from "../api/client";
import { ErrorMessage } from "./Status";

export default function PasswordForm({ userId }) {
  // new and old pass needed
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  // request UI state
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setMessage("");

    if (next.length < 8)
      return setError("New password must be at least 8 characters");
    setLoading(true);

    try {
      await apiFetch(`/users/${userId}`, {
        method: "PATCH",
        auth: true,
        body: { password: next, current_password: current },
      });

      setCurrent("");
      setNext("");
      setMessage("Password changed");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Change Password</h2>
      <ErrorMessage message={error} />
      {/* msg = success or not status */}
      {message && <p role="status">{message}</p>}
      <label>
        Current password{" "}
        <input
          type="password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
          required
          autoComplete="current-password"
        />
      </label>
      <label>
        New password (8+ characters){" "}
        <input
          type="password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          required
          autoComplete="new-password"
        />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Saving..." : "Change password"}
      </button>
    </form>
  );
}
