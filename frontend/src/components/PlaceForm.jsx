import { useState } from "react";
import { ErrorMessage } from "./Status";

const orNull = (s) => (s.trim() === "" ? null : s.trim());

export default function PlaceForm({ initial = {}, onSubmit, submitLabel }) {
  const [form, setForm] = useState({
    loc_name: initial.loc_name ?? "",
    loc_address: initial.loc_address ?? "",
    loc_desc: initial.loc_desc ?? "",
    loc_phone: initial.loc_phone ?? "",
    loc_categories: initial.loc_categories ?? "",
    loc_imgs: initial.loc_imgs ?? "",
    loc_coordinates_lat: String(initial.loc_coordinates_lat ?? ""),
    loc_coordinates_long: String(initial.loc_coordinates_long ?? ""),
    loc_is_power: initial.loc_is_power ?? false,
    tags: (initial.tags ?? []).join(", "),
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
    // requirements guard checks
    const lat =
      form.loc_coordinates_lat.trim() === ""
        ? NaN
        : Number(form.loc_coordinates_lat);
    const long =
      form.loc_coordinates_long.trim() === ""
        ? NaN
        : Number(form.loc_coordinates_long);

    if (!Number.isFinite(lat) || lat < -90 || lat > 90)
      return setError("Latitude must be between -90 and 90");
    if (!Number.isFinite(long) || long < -180 || long > 180)
      return setError("Longitude must be between -180 and 180");

    // shape the data the way the backend expects
    const payload = {
      loc_name: form.loc_name.trim(),
      loc_address: form.loc_address.trim(),
      loc_desc: orNull(form.loc_desc),
      loc_phone: orNull(form.loc_phone),
      loc_categories: orNull(form.loc_categories),
      loc_imgs: orNull(form.loc_imgs),
      loc_coordinates_lat: lat,
      loc_coordinates_long: long,
      loc_is_power: form.loc_is_power,

      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };

    setLoading(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <ErrorMessage message={error} />
      <label>
        Name{" "}
        <input
          name="loc_name"
          value={form.loc_name}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Address{" "}
        <input
          name="loc_address"
          value={form.loc_address}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Description{" "}
        <textarea
          name="loc_desc"
          value={form.loc_desc}
          onChange={handleChange}
        />
      </label>
      <label>
        Phone{" "}
        <input
          name="loc_phone"
          value={form.loc_phone}
          onChange={handleChange}
        />
      </label>
      <label>
        Category{" "}
        <input
          name="loc_categories"
          value={form.loc_categories}
          onChange={handleChange}
        />
      </label>
      <label>
        Image URL{" "}
        <input name="loc_imgs" value={form.loc_imgs} onChange={handleChange} />
      </label>
      <label>
        Latitude{" "}
        <input
          name="loc_coordinates_lat"
          value={form.loc_coordinates_lat}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        Longitude{" "}
        <input
          name="loc_coordinates_long"
          value={form.loc_coordinates_long}
          onChange={handleChange}
          required
        />
      </label>
      <label>
        <input
          name="loc_is_power"
          type="checkbox"
          checked={form.loc_is_power}
          onChange={handleChange}
        />
        Has power outlets
      </label>
      <label>
        Tags (comma separated){" "}
        <input name="tags" value={form.tags} onChange={handleChange} />
      </label>
      <button type="submit" disabled={loading}>
        {loading ? "Saving..." : submitLabel}
      </button>
    </form>
  );
}
