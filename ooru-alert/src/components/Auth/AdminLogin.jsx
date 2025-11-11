import React, { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebase";
import { useNavigate } from "react-router-dom";
import oorubg from "../../images/oorubg.png";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      const userCred = await signInWithEmailAndPassword(auth, email, password);
      const docRef = doc(db, "users", userCred.user.uid);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists() && docSnap.data().role === "admin") {
        navigate("/admin"); // ✅ Go to admin dashboard
      } else {
        alert("Access denied! Not an admin account.");
      }
    } catch (err) {
      console.error(err);
      alert("Login failed.");
    }
  };

  //css
  const style = {
  container: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    backgroundImage: `url(${oorubg})`,
    backgroundSize: "cover",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
    position: "relative",
  },
  overlay: {
    position: "absolute",
    inset: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    zIndex: 0,
  },
  card: {
    position: "relative",
    backgroundColor: "rgba(255, 255, 255, 0.9)",
    padding: "40px 35px",
    borderRadius: "12px",
    boxShadow: "0 8px 25px rgba(0,0,0,0.2)",
    width: "360px",
    textAlign: "center",
    zIndex: 1,
    backdropFilter: "blur(8px)",
  },
  title: {
    fontSize: "30px",
    marginBottom: "25px",
    color: "#2563eb",
    fontWeight: "700",
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "15px",
  },
  input: {
    width: "100%",
    padding: "12px",
    borderRadius: "8px",
    border: "1px solid #ccc",
    fontSize: "16px",
    outline: "none",
    transition: "all 0.3s ease",
  },
  inputFocus: {
    borderColor: "#2563eb",
    boxShadow: "0 0 8px rgba(37,99,235,0.3)",
  },
  button: {
    width: "100%",
    padding: "12px",
    backgroundColor: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    fontSize: "16px",
    fontWeight: "600",
    cursor: "pointer",
    transition: "background-color 0.3s ease",
  },
  buttonHover: {
    backgroundColor: "#1e40af",
  },
};

  
  

  return (
    <>
    <div style={style.container}>
  <div style={style.overlay}></div>
  <div style={style.card}>
    <h2 style={style.title}>Admin Login</h2>
    <form style={style.form} onSubmit={handleAdminLogin}>
      <input
        type="email"
        placeholder="Admin Email"
        style={style.input}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        type="password"
        placeholder="Password"
        style={style.input}
        onChange={(e) => setPassword(e.target.value)}
      />
      <button type="submit" style={style.button}>
        Login
      </button>
    </form>
  </div>
</div>
    </>
  );
}
