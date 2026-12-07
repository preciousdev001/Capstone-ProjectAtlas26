import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";
import PlaceForm from "../components/PlaceForm";

export default function EditPlace() {
  // place id from the URL
  const { id } = useParams();
  const navigate = useNavigate();
  const { userId } = useAuth();
  const { data: place, loading, error } = useFetch(`/locations/${id}`);

  // guard checks and requirements
  if (loading || !userId) return <Loading />;
  if (error) return <ErrorMessage message={error} />;
  if (place.created_by !== userId)
    return <p>Only the creator can edit this place.</p>;

  async function handleSave(payload) {
    await apiFetch(`/locations/${id}`, {
      method: "PATCH",
      auth: true,
      body: payload,
    });
    navigate(`/places/${id}`);
  }

  return (
    <main>
      <h1>Edit place</h1>
      {/* initial={place} prefills the form */}
      <PlaceForm
        initial={place}
        onSubmit={handleSave}
        submitLabel="Save changes"
      />
    </main>
  );
}
