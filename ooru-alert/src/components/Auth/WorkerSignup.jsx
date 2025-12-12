// src/components/Auth/WorkerSignup.jsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth, db } from "../../firebase";
import { doc, setDoc } from "firebase/firestore";

export default function WorkerSignup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [department, setDepartment] = useState("Road");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const uid = cred.user.uid;

      await updateProfile(cred.user, { displayName: name }).catch(() => {});

      await setDoc(doc(db, "users", uid), {
        name,
        email,
        role: "worker",
        department,
        createdAt: new Date().toISOString(),
      });

      alert("Worker account created!");
      navigate("/worker-login");
    } catch (err) {
      console.error("Worker signup failed:", err);
      alert(err.message || "Signup failed!");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: "36px auto", padding: 20 }}>
      <h2>Worker Signup</h2>

      <form onSubmit={handleSignup} style={{ display: "grid", gap: 10 }}>
        <input
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          required
        />

        <input
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          type="email"
          required
        />

        <input
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          type="password"
          minLength={6}
          required
        />

        <label>
          Department:
          <select
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            style={{ marginLeft: 8 }}
          >
            <option value="Road">Road</option>
            <option value="Water">Water</option>
            <option value="Power">Power</option>
            <option value="Waste">Waste</option>
          </select>
        </label>

        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "8px 12px",
              background: "#2563eb",
              color: "white",
              border: "none",
              borderRadius: 6,
            }}
          >
            {loading ? "Signing up…" : "Sign up as Worker"}
          </button>

          <button
            type="button"
            onClick={() => navigate("/worker-login")}
            style={{ padding: "8px 12px", borderRadius: 6 }}
          >
            Back to Login
          </button>
        </div>
      </form>
    </div>
  );
}
