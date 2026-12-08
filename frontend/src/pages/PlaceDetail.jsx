import { Link, useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";
import ReviewForm from "../components/ReviewForm";
import SaveToList from "../components/SaveToList";

export default function PlaceDetail() {
  const { id } = useParams();
  // verify if logged in
  const { isAuthed, userId } = useAuth();
  const navigate = useNavigate();
  const place = useFetch(`/locations/${id}`);
  const reviews = useFetch(`/locations/${id}/reviews`);
  const [deleteError, setDeleteError] = useState("");

  if (place.loading) return <Loading />;
  if (place.error) return <ErrorMessage message={place.error} />;

  const p = place.data;

  // true if the viewer = owner
  const isOwner = Boolean(userId) && p.created_by === userId;

  // delete a place
  async function handleDelete() {
    if (
      !window.confirm(
        "Delete this place? Its reviews and list entries are removed too. This cannot be undone.",
      )
    )
      return;
    setDeleteError("");
    try {
      await apiFetch(`/locations/${id}`, { method: "DELETE", auth: true });
      navigate("/places");
    } catch (err) {
      setDeleteError(err.message);
    }
  }

  return (
    <main>
      <h1>{p.loc_name}</h1>
      <p>{p.loc_address}</p>
      {/* optional fields */}
      {p.loc_desc && <p>{p.loc_desc}</p>}
      {p.loc_phone && <p>Phone: {p.loc_phone}</p>}
      {p.loc_categories && <p>Category: {p.loc_categories}</p>}
      <p>Power outlets: {p.loc_is_power ? "Yes" : "No"}</p>
      {p.tags.length > 0 && <p>Tags: {p.tags.join(", ")}</p>}
      {p.loc_imgs && <img src={p.loc_imgs} alt={p.loc_name} width="300" />}
      {/* owner only */}
      {isOwner && <Link to={`/places/${p.loc_id}/edit`}>Edit place</Link>}
      {isOwner && <button onClick={handleDelete}>Delete place</button>}
      <ErrorMessage message={deleteError} />

      {/* logged in => save to a list; guests => log in */}
      {isAuthed ? (
        <SaveToList locationId={p.loc_id} />
      ) : (
        <p>
          <Link to="/login" state={{ from: { pathname: `/places/${id}` } }}>
            Log in
          </Link>{" "}
          to save this place to a list.
        </p>
      )}

      <h2>Reviews</h2>
      {reviews.loading && <Loading />}
      <ErrorMessage message={reviews.error} />
      {reviews.data && reviews.data.length === 0 && <p>No reviews yet.</p>}
      {/* one block/review */}
      {reviews.data &&
        reviews.data.map((r) => (
          <article key={r.rev_id}>
            <h3>
              {r.rev_title} ({r.rev_rating}/5)
            </h3>
            <p>{r.rev_desc}</p>
            <small>
              by {r.user_name} on {new Date(r.created_at).toLocaleDateString()}
            </small>
          </article>
        ))}

      {/* guest redirects */}
      {!isAuthed && (
        <p>
          <Link to="/login" state={{ from: { pathname: `/places/${id}` } }}>
            Log in
          </Link>{" "}
          to write a review.
        </p>
      )}
      {/* owner restriction */}
      {isAuthed && isOwner && <p>You can't review your own place.</p>}
      {isAuthed && !isOwner && (
        <ReviewForm locationId={id} onPosted={reviews.reload} />
      )}
    </main>
  );
}
