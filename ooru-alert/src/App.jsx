import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import Login from "./components/Auth/Login";
// import Signup from "./components/Auth/Signup";
import WorkerSignup from "./components/Auth/WorkerSignup";
import WorkerLogin from "./components/Auth/WorkerLogin";



import AdminDashboard from "./components/AdminDashboard";
import PublicDashboard from "./components/PublicDashboard";
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import AdminLogin from "./components/Auth/AdminLogin";
import AdminRoute from "./components/Auth/AdminRoute";
import Navbar from "./components/Navbar";
import WorkerDashboard from "./components/WorkerDashboard"; // <-- added

import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

export default function App() {
  const [user, setUser] = React.useState(null);

  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsub();
  }, []);

  return (
    <Router>
      {/* Navbar always visible */}
      <Navbar user={user} />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={!user ? <Login /> : <Navigate to="/dashboard" />} />
        {/* <Route path="/signup" element={!user ? <Signup /> : <Navigate to="/dashboard" />} /> */}
        <Route path="/dashboard" element={user ? <Dashboard /> : <Navigate to="/login" />} />
        {/* <Route path="/report" element={user ? <ReportForm /> : <Navigate to="/login" />} /> */}
        {/* <Route path="/my-tickets" element={user ? <MyTickets /> : <Navigate to="/login" />} /> */}
        <Route path="/worker-signup" element={!user ? <WorkerSignup /> : <Navigate to="/worker" />} />
        <Route path="/worker-login" element={<WorkerLogin />} />
        <Route
          path="/admin"
          element={
            user ? (
              <AdminRoute>
                <AdminDashboard />
              </AdminRoute>
            ) : (
              <Navigate to="/admin-login" />
            )
          }
        />

        <Route path="/public-dashboard" element={<PublicDashboard />} />
        <Route path="/admin-login" element={<AdminLogin />} />

        {/* Worker route: only accessible when logged in */}
        <Route path="/worker" element={user ? <WorkerDashboard /> : <Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}
