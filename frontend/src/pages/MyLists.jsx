import { Link, useNavigate } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";
import ListForm from "../components/ListForm";

export default function MyLists() {
  const { userId } = useAuth();
  const navigate = useNavigate();

  const {
    data: lists,
    loading,
    error,
  } = useFetch(userId ? `/lists?user_id=${userId}&limit=100` : null);

  async function handleCreate(payload) {
    const created = await apiFetch("/lists", {
      method: "POST",
      auth: true,
      body: payload,
    });
    navigate(`/lists/${created.list_id}`);
  }

  //   guard checks
  if (error) return <ErrorMessage message={error} />;
  if (!userId || loading || !lists) return <Loading />;

  return (
    <main>
      <h1>My lists</h1>
      {lists.length === 0 && <p>No lists yet.</p>}
      <ul>
        {lists.map((l) => (
          <li key={l.list_id}>
            <Link to={`/lists/${l.list_id}`}>{l.list_name}</Link>
            {l.list_categories && <small> ({l.list_categories})</small>}
          </li>
        ))}
      </ul>
      <h2>New list</h2>
      <ListForm onSubmit={handleCreate} submitLabel="Create list" />
    </main>
  );
}
