import { useNavigate } from "react-router-dom";
import { apiFetch } from "../api/client";
import PlaceForm from "../components/PlaceForm";

export default function NewPlace() {
  const navigate = useNavigate();

  // PlaceForm calls this w/cleaned data
  async function handleCreate(payload) {
    const created = await apiFetch("/locations", {
      method: "POST",
      auth: true,
      body: payload,
    });
    navigate(`/places/${created.loc_id}`);
  }

  return (
    <main>
      <h1>Add a place</h1>
      <PlaceForm onSubmit={handleCreate} submitLabel="Create place" />
    </main>
  );
}
