import React from "react";
import oorubg from "../images/oorubg.png";

export default function Home() {
  const styles = {
    container: {
      minHeight: "100vh",
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
      fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
      backgroundImage: `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.45)), url(${oorubg})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
      backgroundRepeat: "no-repeat",
      textAlign: "center",
      color: "#ffffff",
      padding: "0 20px",
    },
    heroTitle: {
      fontSize: "52px",
      fontWeight: 800,
      marginBottom: "20px",
      letterSpacing: "1px",
      lineHeight: "1.2",
    },
    heroText: {
      fontSize: "18px",
      maxWidth: "650px",
      color: "#f3f4f6",
      lineHeight: "1.6",
      marginBottom: "30px",
    },
    ctaBtn: {
      padding: "12px 30px",
      backgroundColor: "#2563eb",
      color: "#fff",
      border: "none",
      borderRadius: "6px",
      fontSize: "16px",
      cursor: "pointer",
      transition: "background-color 0.3s ease",
    },
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.heroTitle}>Welcome to ಊರುAlert</h1>
      <p style={styles.heroText}>
        Stay connected with your community. Report, share, and stay updated about what’s happening in your ooru (neighborhood).
      </p>
      <button
        style={styles.ctaBtn}
        onMouseEnter={(e) => (e.target.style.backgroundColor = "#1d4ed8")}
        onMouseLeave={(e) => (e.target.style.backgroundColor = "#2563eb")}
        onClick={() => window.scrollTo({ top: window.innerHeight, behavior: "smooth" })}
      >
        Get Started
      </button>
    </div>
  );
}
