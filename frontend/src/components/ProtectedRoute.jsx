import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// wraps all routes that need login
export default function ProtectedRoute() {
  const { isAuthed } = useAuth();
  const location = useLocation();
  // if logged out - go to login and remember where theyre supposed to go
  if (!isAuthed)
    return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
