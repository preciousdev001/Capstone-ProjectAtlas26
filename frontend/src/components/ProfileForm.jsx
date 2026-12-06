import { useState } from "react";
import { apiFetch } from "../api/client";
import { ErrorMessage } from "./Status";

export default function ProfileForm({ user, onSaved }) {
  const [form, setForm] = useState({
    user_name: user.user_name ?? "",
    user_email: user.user_email ?? "",
    user_prof_img: user.user_prof_img ?? "",
    user_is_business: user.user_is_business,
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function handleChange(e) {
    const value =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiFetch(`/users/${user.user_id}`, {
        method: "PATCH",
        auth: true,
        body: {
          user_name: form.user_name.trim(),
          user_email: form.user_email.trim(),
          // empty image = null and removed
          user_prof_img: form.user_prof_img.trim() || null,
          user_is_business: form.user_is_business,
        },
      });
      //   parent gets notified of updated profile
      onSaved("Profile updated");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Edit profile</h2>
      <ErrorMessage message={error} />
      <label>
        Username{" "}
        <input
          name="user_name"
          value={form.user_name}
          onChange={handleChange}
          required
          maxLength={50}
        />
      </label>
      <label>
        Email{" "}
        <input
          name="user_email"
          type="email"
          value={form.user_email}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Profile image URL{" "}
        <input
          name="user_prof_img"
          value={form.user_prof_img}
          onChange={handleChange}
        />
      </label>
      <label>
        <input
          name="user_is_business"
          type="checkbox"
          checked={form.user_is_business}
          onChange={handleChange}
        />
        Business account
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Saving..." : "Save changes"}
      </button>
    </form>
  );
}
