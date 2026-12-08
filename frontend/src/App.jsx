import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Places from "./pages/Places";
import PlaceDetail from "./pages/PlaceDetail";
import NewPlace from "./pages/NewPlace";
import EditPlace from "./pages/EditPlace";
import MyLists from "./pages/MyLists";
import ListDetail from "./pages/ListDetail";

export default function App() {
  return (
    <>
      {/* outside routes = shows on every page */}
      <Navbar />
      <Routes>
        {/* public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/places" element={<Places />} />
        <Route path="/places/:id" element={<PlaceDetail />} />
        <Route path="/lists/:id" element={<ListDetail />} />
        {/* needs login */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/places/new" element={<NewPlace />} />
          <Route path="/places/:id/edit" element={<EditPlace />} />
          <Route path="/lists" element={<MyLists />} />
        </Route>
        {/* anything else */}
        <Route path="*" element={<h1>Page not found</h1>} />
      </Routes>
    </>
  );
}
