import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useFetch } from "../hooks/useFetch";
import { Loading, ErrorMessage } from "../components/Status";

import ProfileForm from "../components/ProfileForm";
import PasswordForm from "../components/PasswordForm";
import DeleteAccount from "../components/DeleteAccount";

export default function Profile() {
  const { userId } = useAuth();
  // message for when unmounted
  const [notice, setNotice] = useState("");

  const {
    data: user,
    loading,
    error,
    reload,
  } = useFetch(userId ? `/users/${userId}` : null, { auth: true });

  function handleSaved(message) {
    setNotice(message);
    reload();
  }

  if (error) return <ErrorMessage message={error} />;

  if (!userId || loading || !user) return <Loading />;

  return (
    <main>
      <h1>Profile</h1>

      {notice && <p role="status">{notice}</p>}
      {user.user_prof_img && (
        <img src={user.user_prof_img} alt={user.user_name} width="120" />
      )}
      <p>
        {user.user_name} ({user.user_email})
      </p>
      <p>{user.user_is_business ? "Business account" : "Personal account"}</p>
      <ProfileForm user={user} onSaved={handleSaved} />
      <PasswordForm userId={user.user_id} />
      <DeleteAccount userId={user.user_id} />
    </main>
  );
}
