// src/components/AssignWorkerModal.jsx
import React, { useEffect, useState } from "react";
import { getAuth } from "firebase/auth";

export default function AssignWorkerModal({
  open,
  onClose,
  issueId,
  onAssigned,
  API_BASE = "http://localhost:5000/api",
}) {
  const [workers, setWorkers] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState("");
  const [loading, setLoading] = useState(false);

  // Fallback 20 workers (email only — NO workerId)
  const FALLBACK_WORKERS = [
    { name: "Ravi (Road)", email: "ravi@ooru.local" },
    { name: "Kiran (Road)", email: "kiran@ooru.local" },
    { name: "Suresh (Road)", email: "suresh@ooru.local" },
    { name: "Manoj (Road)", email: "manoj@ooru.local" },
    { name: "Deepak (Road)", email: "deepak@ooru.local" },

    { name: "Asha (Water)", email: "asha@ooru.local" },
    { name: "Priya (Water)", email: "priya@ooru.local" },
    { name: "Neha (Water)", email: "neha@ooru.local" },
    { name: "Sanjana (Water)", email: "sanjana@ooru.local" },
    { name: "Meena (Water)", email: "meena@ooru.local" },

    { name: "Vijay (Power)", email: "vijay@ooru.local" },
    { name: "Arun (Power)", email: "arun@ooru.local" },
    { name: "Ramesh (Power)", email: "ramesh@ooru.local" },
    { name: "Ganesh (Power)", email: "ganesh@ooru.local" },
    { name: "Nikhil (Power)", email: "nikhil@ooru.local" },

    { name: "Kavya (Waste)", email: "kavya@ooru.local" },
    { name: "Rita (Waste)", email: "rita@ooru.local" },
    { name: "Suma (Waste)", email: "suma@ooru.local" },
    { name: "Leela (Waste)", email: "leela@ooru.local" },
    { name: "Jaya (Waste)", email: "jaya@ooru.local" },
  ];

  useEffect(() => {
    if (!open) return;

    setSelectedWorker("");
    setWorkers(FALLBACK_WORKERS); // ALWAYS show fallback workers
  }, [open]);

  const handleAssign = async () => {
    if (!selectedWorker) {
      alert("Please select a worker.");
      return;
    }

    const worker = workers.find((w) => w.email === selectedWorker);

    setLoading(true);

    try {
      const headers = {
        "Content-Type": "application/json",
        "x-admin-key": import.meta.env.VITE_ADMIN_KEY, // important
      };

      // PUT /api/issues/:id
      const res = await fetch(`${API_BASE}/issues/${issueId}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          assignedWorkerEmail: worker.email,
          assignedWorkerName: worker.name,
          status: "Assigned",
        }),
      });

      if (!res.ok) {
        console.error("Assign failed", await res.text());
        alert("Backend failed to assign worker");
        setLoading(false);
        return;
      }

      // update admin UI immediately
      onAssigned &&
        onAssigned({
          assignedWorkerEmail: worker.email,
          assignedWorkerName: worker.name,
        });

      onClose();
      alert("Worker assigned!");
    } catch (err) {
      console.error("AssignWorkerModal error", err);
      alert("Error assigning worker");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.35)",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        zIndex: 9999,
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: 20,
          width: 380,
          borderRadius: 8,
          boxShadow: "0 4px 15px rgba(0,0,0,0.2)",
        }}
      >
        <h3>Assign Worker</h3>

        <label>Choose worker:</label>
        <select
          value={selectedWorker}
          onChange={(e) => setSelectedWorker(e.target.value)}
          style={{
            width: "100%",
            padding: 10,
            borderRadius: 6,
            marginTop: 10,
            border: "1px solid #aaa",
          }}
        >
          <option value="">-- select --</option>

          {workers.map((w) => (
            <option key={w.email} value={w.email}>
              {w.name} — {w.email}
            </option>
          ))}
        </select>

        <div style={{ marginTop: 20, display: "flex", justifyContent: "flex-end", gap: 10 }}>
          <button onClick={onClose}>Cancel</button>

          <button
            disabled={!selectedWorker || loading}
            onClick={handleAssign}
            style={{
              background: "#1e88e5",
              color: "white",
              padding: "8px 14px",
              borderRadius: 6,
            }}
          >
            {loading ? "Assigning…" : "Assign"}
          </button>
        </div>
      </div>
    </div>
  );
}
