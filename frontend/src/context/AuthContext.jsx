import { createContext, useContext, useEffect, useState } from "react";
import { apiFetch, TOKEN_KEY } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [userId, setUserId] = useState(null);

  //   when token exists - auth to verify token
  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    apiFetch("/me", { auth: true })
      .then((data) => !cancelled && setUserId(data.user_id))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [token]);

  //   client.js starts if token rejected
  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      setUserId(null);
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, []);

  //   POST /users/login, then store token
  async function login(user_email, password) {
    const data = await apiFetch("/users/login", {
      method: "POST",
      body: { user_email, password },
    });
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
  }

  //   POST /users, creates new user then immediately log them in to get token
  async function register(fields) {
    await apiFetch("/users", { method: "POST", body: fields });
    await login(fields.user_email, fields.password);
  }

  //   logout - wiping token clean
  function logout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUserId(null);
  }
  // values useAuth can return
  const value = {
    token,
    userId,
    isAuthed: Boolean(token),
    login,
    register,
    logout,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
