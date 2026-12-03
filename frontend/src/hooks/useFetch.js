import { useEffect, useState } from "react";
import { apiFetch } from "../api/client";

export function useFetch(path, { auth = false } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
  });
}
