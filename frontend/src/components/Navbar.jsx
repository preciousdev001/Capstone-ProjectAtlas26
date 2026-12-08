import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthed, logout } = useAuth();
  const navigate = useNavigate();

  // clear sesh, then reroute to landing page
  function handleLogout() {
    logout();
    navigate("/");
  }
  return (
    <nav>
      <Link to="/">Project Atlas</Link>
      {/* search is public */}
      <Link to="/places">Search</Link>
      {/* logged in = dash and logout, logged out = login and reg */}
      {isAuthed ? (
        <>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/places/new">Add place</Link>
          <Link to="/lists">My lists</Link>
          <button type="button" onClick={handleLogout}>
            <Link to="/profile">Profile</Link>
            Log Out
          </button>
        </>
      ) : (
        <>
          <Link to="/login">Log in</Link>
          <Link to="/register">Register</Link>
        </>
      )}
    </nav>
  );
}
