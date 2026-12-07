import { useState } from "react";
import { apiFetch } from "../api/client";
import { ErrorMessage } from "./Status";

// onPosted = parent function to refresh list
export default function ReviewForm({ locationId, onPosted }) {
  // usestates
  const [form, setForm] = useState({
    rev_title: "",
    rev_desc: "",
    rev_rating: "5",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    // number req and check
    const rating = Number(form.rev_rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 5) {
      return setError("Rating must be between 0 and 5");
    }
    setLoading(true);
    try {
      await apiFetch(`/locations/${locationId}/reviews`, {
        method: "POST",
        auth: true,
        body: { ...form, rev_rating: rating },
      });
      setForm({ rev_title: "", rev_desc: "", rev_rating: "5" });
      // parent refetches reviews
      onPosted();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h3>Write a review</h3>
      <ErrorMessage message={error} />
      <label>
        Title
        <input
          name="rev_title"
          value={form.rev_title}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Review
        <textarea
          name="rev_desc"
          value={form.rev_desc}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Rating (0-5)
        <input
          name="rev_rating"
          type="number"
          min="0"
          max="5"
          step="0.5"
          value={form.rev_rating}
          onChange={handleChange}
          required
        />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Posting..." : "Post review"}
      </button>
    </form>
  );
}
