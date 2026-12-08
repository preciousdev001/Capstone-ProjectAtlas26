import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";
import ListForm from "../components/ListForm";

export default function ListDetail() {
  // id from the url
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId } = useAuth();
  const { data: list, loading, error, reload } = useFetch(`/lists/${id}`);

  // states for errors,etc. and guard checks
  const [actionError, setActionError] = useState("");
  const [editing, setEditing] = useState(false);

  if (loading) return <Loading />;
  if (error) return <ErrorMessage message={error} />;
  //   owner only check
  const isOwner = Boolean(userId) && list.user_id === userId;

  //   remove specific item
  async function handleRemove(item) {
    if (!window.confirm(`Remove ${item.loc_name} from this list?`)) return;
    setActionError("");
    try {
      await apiFetch(`/lists/${id}/locations/${item.list_loc_id}`, {
        method: "DELETE",
        auth: true,
      });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleSave(payload) {
    // only update specific fields
    await apiFetch(`/lists/${id}`, {
      method: "PATCH",
      auth: true,
      body: payload,
    });
    setEditing(false);
    reload();
  }

  // delete entire list
  async function handleDelete() {
    if (
      !window.confirm(
        "Delete this list? The places themselves are not deleted.",
      )
    )
      return;
    setActionError("");
    try {
      await apiFetch(`/lists/${id}`, { method: "DELETE", auth: true });
      navigate("/lists");
    } catch (err) {
      setActionError(err.message);
    }
  }

  return (
    <main>
      {/* edit form replaces the heading while editing */}
      {editing ? (
        <>
          <ListForm
            initial={list}
            onSubmit={handleSave}
            submitLabel="Save changes"
          />
          <button onClick={() => setEditing(false)}>Cancel</button>
        </>
      ) : (
        <>
          <h1>{list.list_name}</h1>
          {list.list_desc && <p>{list.list_desc}</p>}
          {list.list_categories && <p>Category: {list.list_categories}</p>}
          {/* owner only */}
          {isOwner && (
            <button onClick={() => setEditing(true)}>Edit list</button>
          )}
          {isOwner && <button onClick={handleDelete}>Delete list</button>}
        </>
      )}
      <ErrorMessage message={actionError} />

      <h2>Places</h2>
      {list.locations.length === 0 && <p>No places in this list yet.</p>}
      <ol>
        {list.locations.map((item) => (
          <li key={item.list_loc_id}>
            <Link to={`/places/${item.loc_id}`}>{item.loc_name}</Link>
            {item.list_loc_desc && <small> - {item.list_loc_desc}</small>}
            {/* owner only */}
            {isOwner && (
              <button onClick={() => handleRemove(item)}>Remove</button>
            )}
          </li>
        ))}
      </ol>
    </main>
  );
}
