import { useAuth } from "../context/AuthContext";
import { Loading } from "../components/Status";

export default function Dashboard() {
  const { userId } = useAuth();

  //   need to add /me or userid get route here

  if (!userId) return <Loading />;
  return (
    <div>
      <h1>Dashboard</h1>
      <p>Logged in as use id: {userId}</p>
      {/* chart to do variety of things, will build later */}
      <ul>
        <li>Search Places (coming soon)</li>
        <li>Create a Place (coming soon)</li>
        <li>My List (coming soon)</li>
        <li>My Profile (coming soon)</li>
      </ul>
    </div>
  );
}
