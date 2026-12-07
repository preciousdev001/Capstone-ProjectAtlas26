import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";

// results/page - backend max = 100
const LIMIT = 10;

export default function Places() {
  const [params, setParams] = useSearchParams();
  // filters
  const active = {
    q: params.get("q") || "",
    category: params.get("category") || "",
    tag: params.get("tag") || "",
    isPower: params.get("isPower") === "true",
  };
  // current page start
  const offset = Math.max(parseInt(params.get("offset"), 10) || 0, 0);
  const [form, setForm] = useState(active);

  // copy the URL params, then add paging - req matches backend
  const query = new URLSearchParams(params);
  query.set("limit", LIMIT);
  query.set("offset", offset);

  const { data: places, loading, error } = useFetch(`/locations?${query}`);

  function handleChange(e) {
    const value =
      e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setForm({ ...form, [e.target.name]: value });
  }

  // apply the filters to the URL
  function handleSubmit(e) {
    e.preventDefault();
    const next = new URLSearchParams();
    // only filters with a value
    if (form.q.trim()) next.set("q", form.q.trim());
    if (form.category.trim()) next.set("category", form.category.trim());
    if (form.tag.trim()) next.set("tag", form.tag.trim());
    if (form.isPower) next.set("isPower", "true");
    setParams(next);
  }

  // move to another page while keeping the current filters
  function goTo(newOffset) {
    const next = new URLSearchParams(params);
    next.set("offset", newOffset);
    setParams(next);
  }

  return (
    <main>
      <h1>Search places</h1>
      <form onSubmit={handleSubmit}>
        <input
          name="q"
          placeholder="Name or address"
          value={form.q}
          onChange={handleChange}
        />
        <input
          name="category"
          placeholder="Category"
          value={form.category}
          onChange={handleChange}
        />
        <input
          name="tag"
          placeholder="Tag"
          value={form.tag}
          onChange={handleChange}
        />
        <label>
          <input
            name="isPower"
            type="checkbox"
            checked={form.isPower}
            onChange={handleChange}
          />
          Has power outlets
        </label>
        <button type="submit">Search</button>
      </form>

      {/* guarchecks  */}
      {loading && <Loading />}
      <ErrorMessage message={error} />

      {places && places.length === 0 && <p>No results found.</p>}
      {places && places.length > 0 && (
        <ul>
          {places.map((p) => (
            // key - tracks lists
            <li key={p.loc_id}>
              <Link to={`/places/${p.loc_id}`}>{p.loc_name}</Link> -{" "}
              {p.loc_address}
              {/* tags = arrays in backend */}
              {p.tags.length > 0 && <small> [{p.tags.join(", ")}]</small>}
            </li>
          ))}
        </ul>
      )}

      {/* short page = end of list */}
      <button
        disabled={offset === 0}
        onClick={() => goTo(Math.max(offset - LIMIT, 0))}
      >
        Previous
      </button>
      <button
        disabled={!places || places.length < LIMIT}
        onClick={() => goTo(offset + LIMIT)}
      >
        Next
      </button>
    </main>
  );
}
