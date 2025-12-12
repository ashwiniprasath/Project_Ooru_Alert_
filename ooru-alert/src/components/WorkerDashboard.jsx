// src/components/WorkerDashboard.jsx
import React, { useEffect, useState, useRef } from "react";
import { getAuth } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

/**
 * Worker Dashboard (accept / reject / complete)
 * - Supports local ID-login (localStorage.workerAuth) or Firebase-auth
 * - Buttons:
 *    [Accept] -> status: "In Progress"
 *    [Reject] -> status: "Assigned" (keeps it assigned, but records rejection)
 *    [Mark Completed] -> status: "Completed"
 */

export default function WorkerDashboard() {
  const API_BASE = "http://localhost:5000/api";
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const prevIdsRef = useRef(new Set());
  const [worker, setWorker] = useState(null); // { uid, workerId, name, department }
  const [busyMap, setBusyMap] = useState({}); // track per-task loading state

  // resolve worker identity at component mount
  useEffect(() => {
    const resolveWorker = async () => {
      // 1) localStorage fallback
      const store = localStorage.getItem("workerAuth");
      if (store) {
        try {
          const parsed = JSON.parse(store);
          setWorker(parsed);
          return;
        } catch {}
      }
      // 2) firebase auth fallback
      try {
        const authInstance = getAuth();
        const user = authInstance.currentUser;
        if (user) {
          const snap = await getDoc(doc(db, "users", user.uid));
          if (snap.exists() && snap.data().role === "worker") {
            setWorker({
              uid: user.uid,
              workerId: snap.data().workerId || null,
              name: snap.data().name || user.displayName || "Worker",
              department: snap.data().department || null,
            });
            return;
          }
        }
      } catch (err) {
        console.warn("Error resolving firebase worker:", err);
      }
      setWorker(null);
    };

    resolveWorker();
  }, []);

  // helper to build headers with token & admin key when available
  const buildHeaders = async () => {
    const headers = { "Content-Type": "application/json" };
    const authInstance = getAuth();
    const user = authInstance.currentUser;
    if (user) {
      try {
        const token = await user.getIdToken(true);
        headers["Authorization"] = `Bearer ${token}`;
      } catch (e) { console.warn("token error", e); }
    }
    const adminKey = import.meta.env.VITE_ADMIN_KEY;
    if (adminKey) headers["x-admin-key"] = adminKey;
    return headers;
  };

  // fetch tasks assigned to the worker
  const fetchTasks = async () => {
    if (!worker) return;
    try {
      const headers = await buildHeaders();

      // Try backend filter by workerId first
      const assignedId = worker.workerId || worker.uid;
      const res = await fetch(`${API_BASE}/issues?assignedTo=${assignedId}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setTasks(data);
        return;
      }

      // fallback: fetch all and filter
      const allRes = await fetch(`${API_BASE}/issues`, { headers });
      const all = await allRes.json();
      const myTasks = all.filter(
        (t) => t.assignedWorkerId === worker.workerId || t.assignedWorkerId === worker.uid
      );
      setTasks(myTasks);
    } catch (err) {
      console.error("Error fetching worker tasks:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!worker) return;
    setLoading(true);
    fetchTasks();
    const timer = setInterval(fetchTasks, 10000);
    return () => clearInterval(timer);
  }, [worker]);

  // notify on newly arrived tasks
  useEffect(() => {
    const currentIds = new Set(tasks.map((t) => t._id));
    const prev = prevIdsRef.current;
    currentIds.forEach((id) => {
      if (!prev.has(id)) {
        const task = tasks.find((tt) => tt._id === id);
        if (task) {
          alert(`New Task Assigned!\n${task.issueTitle || ""}\n${task.description || ""}`);
        }
      }
    });
    prevIdsRef.current = currentIds;
  }, [tasks]);

  const setBusy = (id, val) => setBusyMap((p) => ({ ...p, [id]: val }));

  // common update function
  const updateTaskStatus = async (id, payload, optimisticLocal = true) => {
    try {
      setBusy(id, true);
      const headers = await buildHeaders();
      const res = await fetch(`${API_BASE}/issues/${id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const txt = await res.text().catch(() => null);
        throw new Error(`Server returned ${res.status} ${txt}`);
      }

      // optimistic update: update this task in UI or remove if completed
      if (payload.status === "Completed") {
        setTasks((prev) => prev.filter((t) => t._id !== id));
      } else {
        setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, ...payload } : t)));
      }
    } catch (err) {
      console.error("Update failed:", err);
      alert("Action failed. See console for details.");
    } finally {
      setBusy(id, false);
    }
  };

  // Accept: worker accepts the assigned task -> mark In Progress
  const handleAccept = async (id) => {
    if (!worker) return alert("Worker not signed in");
    const payload = {
      status: "In Progress",
      acceptedBy: worker.workerId || worker.uid,
      acceptedByName: worker.name || null,
    };
    await updateTaskStatus(id, payload);
  };

  // Reject: worker rejects -> keep status as Assigned but record a rejection
  const handleReject = async (id) => {
    if (!worker) return alert("Worker not signed in");
    const payload = {
      status: "Assigned", // stays Assigned
      rejectedBy: worker.workerId || worker.uid,
      rejectedByName: worker.name || null,
    };
    await updateTaskStatus(id, payload);
  };

  // Complete: worker marks completed -> status Completed
  const handleComplete = async (id) => {
    if (!worker) return alert("Worker not signed in");
    const payload = {
      status: "Completed",
      completedBy: worker.workerId || worker.uid,
      completedByName: worker.name || null,
    };
    await updateTaskStatus(id, payload);
    alert("Marked Completed — admin will be notified.");
  };

  if (!worker && !loading) return <div style={{ padding: 20 }}>Please sign in as a worker (Worker Login).</div>;
  if (loading || !worker) return <div style={{ padding: 20 }}>Loading tasks...</div>;
  if (!tasks || tasks.length === 0) return <div style={{ padding: 20 }}>No assigned tasks at the moment.</div>;

  return (
    <div style={{ padding: 20 }}>
      <h2>Your Assigned Tasks — {worker.name} {worker.workerId ? `(${worker.workerId})` : ""}</h2>
      <div style={{ display: "grid", gap: 12 }}>
        {tasks.map((t) => (
          <div key={t._id} style={{ border: "1px solid #ddd", padding: 12, borderRadius: 8, background: "#fff" }}>
            <h3 style={{ margin: 0 }}>{t.issueTitle}</h3>
            <p style={{ margin: "6px 0" }}>{t.description}</p>
            <p style={{ margin: "6px 0" }}><strong>Area:</strong> {t.area}</p>
            <p style={{ margin: "6px 0" }}><strong>Status:</strong> {t.status}</p>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                onClick={() => handleAccept(t._id)}
                disabled={!!busyMap[t._id] || t.status === "In Progress" || t.status === "Completed"}
                style={{ padding: "8px 10px", borderRadius: 6, background: "#0284c7", color: "white", border: "none", cursor: "pointer" }}
              >
                {busyMap[t._id] ? "..." : "Accept"}
              </button>

              <button
                onClick={() => handleReject(t._id)}
                disabled={!!busyMap[t._id] || t.status === "Completed"}
                style={{ padding: "8px 10px", borderRadius: 6, border: "1px solid #ccc", background: "#fff", cursor: "pointer" }}
              >
                {busyMap[t._id] ? "..." : "Reject"}
              </button>

              <button
                onClick={() => handleComplete(t._id)}
                disabled={!!busyMap[t._id] || t.status === "Completed"}
                style={{ padding: "8px 10px", borderRadius: 6, background: "#16a34a", color: "white", border: "none", cursor: "pointer" }}
              >
                {busyMap[t._id] ? "..." : "Mark Completed"}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
