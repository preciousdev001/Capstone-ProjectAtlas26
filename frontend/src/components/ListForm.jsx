import { useState } from "react";
import { ErrorMessage } from "./Status";

const orNull = (s) => (s.trim() === "" ? null : s.trim());

export default function ListForm({ initial = {}, onSubmit, submitLabel }) {
  const [form, setForm] = useState({
    list_name: initial.list_name ?? "",
    list_desc: initial.list_desc ?? "",
    list_categories: initial.list_categories ?? "",
  });

  // guard checks
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await onSubmit({
        list_name: form.list_name.trim(),
        list_desc: orNull(form.list_desc),
        list_categories: orNull(form.list_categories),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <ErrorMessage message={error} />
      <label>
        Name{" "}
        <input
          name="list_name"
          value={form.list_name}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Description{" "}
        <textarea
          name="list_desc"
          value={form.list_desc}
          onChange={handleChange}
        />
      </label>
      <label>
        Category{" "}
        <input
          name="list_categories"
          value={form.list_categories}
          onChange={handleChange}
        />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
