import { useAuth } from "../context/AuthContext";
import { Loading } from "../components/Status";
import { Link } from "react-router-dom";

export default function Dashboard() {
  const { userId } = useAuth();

  if (!userId) return <Loading />;
  return (
    <div>
      <h1>Dashboard</h1>
      <p>Logged in as user id: {userId}</p>
      {/* chart to do variety of things, will build later */}
      <ul>
        <li>
          <Link to="/places">Search Places</Link>
        </li>
        <li>
          <Link to="/places/new">Create a Place</Link>
        </li>
        <li>
          <Link to="/lists">My lists</Link>
        </li>
        <li>
          <Link to="/profile">My Profile</Link>
        </li>
      </ul>
    </div>
  );
}
