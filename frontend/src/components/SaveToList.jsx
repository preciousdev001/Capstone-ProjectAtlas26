import { useState } from "react";
import { Link } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "./Status";

// locationId = place to save
export default function SaveToList({ locationId }) {
  const { userId } = useAuth();

  const { data: lists, error } = useFetch(
    userId ? `/lists?user_id=${userId}&limit=100` : null,
  );

  //   the states to keep up
  const [listId, setListId] = useState("");
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaveError("");
    setMessage("");

    if (!listId) return setSaveError("Choose a list first");
    setSaving(true);
    try {
      await apiFetch(`/lists/${listId}/locations`, {
        method: "POST",
        auth: true,
        body: { loc_id: locationId },
      });

      setMessage("Saved to list");
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (error) return <ErrorMessage message={error} />;
  if (!lists) return <Loading />;
  //   add link to create new list
  if (lists.length === 0)
    return (
      <p>
        You have no lists yet. <Link to="/lists">Create one</Link> to save
        places.
      </p>
    );

  return (
    <form onSubmit={handleSave}>
      <h3>Save to a list</h3>
      <ErrorMessage message={saveError} />

      {message && <p role="status">{message}</p>}
      <select value={listId} onChange={(e) => setListId(e.target.value)}>
        <option value="">Choose a list...</option>
        {lists.map((l) => (
          <option key={l.list_id} value={l.list_id}>
            {l.list_name}
          </option>
        ))}
      </select>
      <button type="submit" disabled={saving}>
        {saving ? "Saving..." : "Save"}
      </button>
    </form>
  );
}
