import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ErrorMessage } from "./Status";

export default function DeleteAccount({ userId }) {
  const { logout } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    // double check to del profile
    if (!window.confirm("Delete your account? This cannot be undone.")) return;

    setLoading(true);

    try {
      await apiFetch(`/users/${userId}`, {
        method: "DELETE",
        auth: true,
        body: { password },
      });

      logout();
      navigate("/");
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Delete account</h2>
      <p>
        Your lists and reviews are deleted. Places you added stay, without an
        owner.
      </p>
      <ErrorMessage message={error} />
      <label>
        Confirm password{" "}
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          autoComplete="current-password"
        />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Deleting..." : "Delete my account"}
      </button>
    </form>
  );
}
