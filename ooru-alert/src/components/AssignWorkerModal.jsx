// src/components/AssignWorkerModal.jsx
import React, { useEffect, useState } from "react";

export default function AssignWorkerModal({ open, onClose, issueId, onAssigned }) {
  const [workers, setWorkers] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState("");
  const [loading, setLoading] = useState(false);

  const API_BASE = "http://localhost:5000/api";

  // 20 Static Demo Workers (valid ObjectIds)
  const STATIC_WORKERS = [
    { _id: "507f1f77bcf86cd799439001", name: "Ravi (Road)", email: "ravi@ooru.local" },
    { _id: "507f1f77bcf86cd799439002", name: "Kiran (Road)", email: "kiran@ooru.local" },
    { _id: "507f1f77bcf86cd799439003", name: "Suresh (Road)", email: "suresh@ooru.local" },
    { _id: "507f1f77bcf86cd799439004", name: "Manoj (Road)", email: "manoj@ooru.local" },
    { _id: "507f1f77bcf86cd799439005", name: "Deepak (Road)", email: "deepak@ooru.local" },

    { _id: "507f1f77bcf86cd799439006", name: "Asha (Water)", email: "asha@ooru.local" },
    { _id: "507f1f77bcf86cd799439007", name: "Priya (Water)", email: "priya@ooru.local" },
    { _id: "507f1f77bcf86cd799439008", name: "Neha (Water)", email: "neha@ooru.local" },
    { _id: "507f1f77bcf86cd799439009", name: "Sanjana (Water)", email: "sanjana@ooru.local" },
    { _id: "507f1f77bcf86cd79943900a", name: "Meena (Water)", email: "meena@ooru.local" },

    { _id: "507f1f77bcf86cd79943900b", name: "Vijay (Power)", email: "vijay@ooru.local" },
    { _id: "507f1f77bcf86cd79943900c", name: "Arun (Power)", email: "arun@ooru.local" },
    { _id: "507f1f77bcf86cd79943900d", name: "Ramesh (Power)", email: "ramesh@ooru.local" },
    { _id: "507f1f77bcf86cd79943900e", name: "Ganesh (Power)", email: "ganesh@ooru.local" },
    { _id: "507f1f77bcf86cd79943900f", name: "Nikhil (Power)", email: "nikhil@ooru.local" },

    { _id: "507f1f77bcf86cd799439010", name: "Kavya (Waste)", email: "kavya@ooru.local" },
    { _id: "507f1f77bcf86cd799439011", name: "Rita (Waste)", email: "rita@ooru.local" },
    { _id: "507f1f77bcf86cd799439012", name: "Suma (Waste)", email: "suma@ooru.local" },
    { _id: "507f1f77bcf86cd799439013", name: "Leela (Waste)", email: "leela@ooru.local" },
    { _id: "507f1f77bcf86cd799439014", name: "Jaya (Waste)", email: "jaya@ooru.local" },
  ];

  useEffect(() => {
    if (open) {
      setWorkers(STATIC_WORKERS);
      setSelectedWorker("");
    }
  }, [open]);

  const handleAssign = async () => {
    if (!selectedWorker) {
      alert("Please select a worker.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/admin/issues/${issueId}/assign`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-key": import.meta.env.VITE_ADMIN_KEY,
        },
        body: JSON.stringify({ workerId: selectedWorker }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        console.error("Assign error:", data);
        alert("Failed to assign worker.");
        setLoading(false);
        return;
      }

      const worker = STATIC_WORKERS.find((w) => w._id === selectedWorker) || { _id: selectedWorker, name: selectedWorker };

      // ⭐ IMPORTANT CHANGE: pass issueId as first arg so AdminDashboard's onAssigned gets it
      if (typeof onAssigned === "function") {
        try {
          onAssigned(issueId, {
            assignedWorkerId: worker._id,
            assignedWorkerName: worker.name,
          });
        } catch (e) {
          console.warn("onAssigned callback failed:", e);
        }
      }

      alert("Worker assigned successfully!");
      onClose();
    } catch (err) {
      console.error("AssignWorkerModal error:", err);
      alert("Assignment failed.");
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
        zIndex: 2000,
      }}
    >
      <div
        style={{
          background: "#fff",
          padding: 20,
          borderRadius: 8,
          width: 380,
          boxShadow: "0 4px 15px rgba(0,0,0,0.2)",
        }}
      >
        <h3>Assign Worker</h3>

        <label>Select a worker:</label>
        <select
          style={{
            width: "100%",
            padding: 10,
            marginTop: 10,
            borderRadius: 6,
            border: "1px solid #999",
          }}
          value={selectedWorker}
          onChange={(e) => setSelectedWorker(e.target.value)}
        >
          <option value="">-- Choose Worker --</option>
          {workers.map((w) => (
            <option key={w._id} value={w._id}>
              {w.name} ({w.email})
            </option>
          ))}
        </select>

        <div
          style={{
            marginTop: 20,
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
          }}
        >
          <button onClick={onClose} disabled={loading}>
            Cancel
          </button>

          <button
            onClick={handleAssign}
            disabled={loading}
            style={{
              padding: "8px 14px",
              borderRadius: 6,
              background: "green",
              color: "white",
              fontWeight: "bold",
              minWidth: 100,
            }}
          >
            {loading ? "Assigning..." : "Assign"}
          </button>
        </div>
      </div>
    </div>
  );
}
