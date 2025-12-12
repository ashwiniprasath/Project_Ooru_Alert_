// src/components/Navbar.jsx
import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { auth } from "../firebase";
import { signOut } from "firebase/auth";
import useUserRole from "../hooks/useUserRole"; // fixed import (default export)

export default function Navbar({ user }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // get role from Firestore via hook
  const { role, loadingRole } = useUserRole();

  const navLinks = [
    { name: "Home", path: "/" },
    { name: "Community", path: "/public-dashboard" },
    { name: "About", path: "/#about" },
    { name: "Contact", path: "/#contact" },
  ];

  const toggleMobileMenu = () => setIsMobileMenuOpen(!isMobileMenuOpen);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/"); // redirect to home after logout
    } catch (error) {
      console.error("Error logging out:", error);
    }
  };

  const styles = {
    navbar: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      padding: "15px 40px",
      backgroundColor: "#ffffffff",
      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
      position: "sticky",
      top: 0,
      zIndex: 1000,
    },
    logo: {
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      fontSize: "24px",
      fontWeight: "bold",
      color: "#2563eb",
      cursor: "pointer",
    },
    navItems: {
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      display: "flex",
      alignItems: "center",
      gap: "25px",
    },
    link: (active) => ({
      textDecoration: "none",
      color: active ? "#2563eb" : "#333",
      fontWeight: active ? "600" : "500",
      fontSize: "16px",
      transition: "color 0.3s ease",
    }),
    navBtn: {
      padding: "8px 16px",
      backgroundColor: "#2563eb",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      fontSize: "15px",
      cursor: "pointer",
      transition: "background-color 0.3s ease",
    },
    logoutBtn: {
      padding: "8px 16px",
      backgroundColor: "#ef4444",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      fontSize: "15px",
      cursor: "pointer",
      marginLeft: "10px",
      transition: "background-color 0.3s ease",
    },
    bar: {
      height: "3px",
      width: "25px",
      backgroundColor: "#2563eb",
      margin: "4px 0",
      borderRadius: "2px",
    },
    mobileMenu: {
      display: isMobileMenuOpen ? "flex" : "none",
      flexDirection: "column",
      gap: "15px",
      position: "absolute",
      top: "70px",
      right: "20px",
      backgroundColor: "#ffffff",
      padding: "20px",
      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
      borderRadius: "10px",
      width: "220px",
    },
  };

  return (
    <nav style={styles.navbar}>
      <div style={styles.logo} onClick={() => navigate("/")}>
        ಊರುAlert
      </div>

      {/* Desktop Menu */}
      <div className="desktop-menu" style={styles.navItems}>
        {navLinks.map((link) => (
          <Link
            key={link.name}
            to={link.path}
            style={styles.link(location.pathname === link.path)}
          >
            {link.name}
          </Link>
        ))}

        {/* ROLE-BASED LINKS / LOGIN / DASHBOARD */}
        {loadingRole && user && <span style={{ color: "#777" }}>Loading...</span>}

        {!user ? (
          <>
            <button
              style={styles.navBtn}
              onClick={() => navigate("/login")}
              onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
              onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
            >
              Login / Signup
            </button>
            <Link
            to="/worker-signup"
            style={styles.link(location.pathname === "/worker-signup")}
>
             Worker Signup
             </Link>

            <button
              style={styles.navBtn}
              onClick={() => navigate("/admin-login")}
              onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
              onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
            >
              Admin Login
            </button>
          </>
        ) : (
          <>
            {/* show link according to role */}
            {role === "user" && (
              <button
                style={styles.navBtn}
                onClick={() => navigate("/dashboard")}
                onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
                onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
              >
                Dashboard
              </button>
            )}

            {role === "worker" && (
              <button
                style={styles.navBtn}
                onClick={() => navigate("/worker")}
                onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
                onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
              >
                Worker Panel
              </button>
            )}

            {role === "admin" && (
              <button
                style={styles.navBtn}
                onClick={() => navigate("/admin")}
                onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
                onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
              >
                Admin Dashboard
              </button>
            )}

            {/* fallback: if role not determined yet, still show Dashboard */}
            {!role && (
              <button
                style={styles.navBtn}
                onClick={() => navigate("/dashboard")}
                onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
                onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
              >
                Dashboard
              </button>
            )}

            <button
              style={styles.logoutBtn}
              onClick={handleLogout}
              onMouseEnter={(e) => (e.target.style.backgroundColor = "#dc2626")}
              onMouseLeave={(e) => (e.target.style.backgroundColor = "#ef4444")}
            >
              Logout
            </button>
          </>
        )}
      </div>

      {/* Hamburger Icon */}
      <div
        className="hamburger"
        onClick={toggleMobileMenu}
        style={{ display: "none", flexDirection: "column", cursor: "pointer" }}
      >
        <div style={styles.bar}></div>
        <div style={styles.bar}></div>
        <div style={styles.bar}></div>
      </div>

      {/* Mobile Menu */}
      <div style={styles.mobileMenu}>
        {navLinks.map((link) => (
          <Link
            key={link.name}
            to={link.path}
            onClick={() => setIsMobileMenuOpen(false)}
            style={styles.link(location.pathname === link.path)}
          >
            {link.name}
          </Link>
        ))}

        {!user ? (
          <>
            <Link
              to="/login"
              onClick={() => setIsMobileMenuOpen(false)}
              style={styles.link(location.pathname === "/login")}
            >
              Login
            </Link>
            <Link
              to="/signup"
              onClick={() => setIsMobileMenuOpen(false)}
              style={styles.link(location.pathname === "/signup")}
            >
              Signup
            </Link>
            <Link
              to="/admin-login"
              onClick={() => setIsMobileMenuOpen(false)}
              style={styles.link(location.pathname === "/admin-login")}
            >
              Admin Login
            </Link>
          </>
        ) : (
          <>
            {role === "user" && (
              <button
                style={styles.navBtn}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate("/dashboard");
                }}
              >
                Dashboard
              </button>
            )}

            {role === "worker" && (
              <button
                style={styles.navBtn}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate("/worker");
                }}
              >
                Worker Panel
              </button>
            )}

            {role === "admin" && (
              <button
                style={styles.navBtn}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate("/admin");
                }}
              >
                Admin Dashboard
              </button>
            )}

            {!role && (
              <button
                style={styles.navBtn}
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate("/dashboard");
                }}
              >
                Dashboard
              </button>
            )}

            <button
              style={styles.logoutBtn}
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleLogout();
              }}
            >
              Logout
            </button>
          </>
        )}
      </div>

      <style>
        {`
          @media (max-width: 768px) {
            .desktop-menu { display: none; }
            .hamburger { display: flex; }
          }
        `}
      </style>
    </nav>
  );
}
