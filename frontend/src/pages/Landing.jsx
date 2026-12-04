import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Landing() {
  const { isAuthed } = useAuth();
  return (
    <main>
      <h1>Project Atlas</h1>
      {/* basic overview of what they can do */}
      <p>Discover places, save them to lists, and review them.</p>
      {isAuthed ? (
        <Link to="/dashboard">Go to dashboard</Link>
      ) : (
        <>
          <Link to="/register">Create an Account</Link>
          <Link to="/login">Log In</Link>
        </>
      )}
    </main>
  );
}
