// src/components/WorkerDashboard.jsx
import React, { useEffect, useState, useRef } from "react";
import { getAuth } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../firebase";

/**
 * Worker Dashboard (email+password workers)
 * - Worker identification: Firebase auth email (or localStorage.workerAuth fallback)
 * - Buttons:
 *    [Accept] -> status: "In Progress"
 *    [Reject] -> status: "Assigned" (records rejection info)
 *    [Mark Completed] -> prompts for completion image (required) and sets status: "Completed"
 *
 * Notes:
 * - Backend endpoint used for updates: PUT /api/issues/:id
 * - For completion image we send multipart/form-data with field "completionImage" (backend supports this).
 */

export default function WorkerDashboard() {
  const API_BASE = "http://localhost:5000/api";
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const prevIdsRef = useRef(new Set());
  const [worker, setWorker] = useState(null); // { uid, email, name, department }
  const [busyMap, setBusyMap] = useState({}); // per-task loading state

  // modal state for completion image
  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const [completionFile, setCompletionFile] = useState(null);
  const [completionTaskId, setCompletionTaskId] = useState(null);
  const [completionSubmitting, setCompletionSubmitting] = useState(false);

  // resolve worker identity at component mount
  useEffect(() => {
    const resolveWorker = async () => {
      // 1) localStorage fallback (if you used localStorage.workerAuth previously)
      const store = localStorage.getItem("workerAuth");
      if (store) {
        try {
          const parsed = JSON.parse(store);
          if (parsed && parsed.email) {
            setWorker({
              uid: parsed.uid || null,
              email: parsed.email,
              name: parsed.name || parsed.email.split("@")[0],
              department: parsed.department || null,
            });
            return;
          }
        } catch (e) {
          console.debug("workerAuth parse failed", e);
        }
      }

      // 2) firebase auth fallback
      try {
        const authInstance = getAuth();
        const user = authInstance.currentUser;
        if (user) {
          // try to read additional profile info from Firestore "users" doc (if exists)
          let name = user.displayName || user.email.split("@")[0] || "Worker";
          let department = null;
          try {
            const snap = await getDoc(doc(db, "users", user.uid));
            if (snap.exists() && snap.data().role === "worker") {
              const data = snap.data();
              name = data.name || name;
              department = data.department || null;
            }
          } catch (e) {
            console.debug("Could not fetch users doc for worker:", e?.message || e);
          }

          setWorker({
            uid: user.uid,
            email: user.email,
            name,
            department,
          });
          return;
        }
      } catch (err) {
        console.warn("Error resolving firebase worker:", err);
      }

      // if no worker info found:
      setWorker(null);
    };

    resolveWorker();
  }, []);

  // helper to build headers: includes Authorization bearer token if available and x-admin-key if present
  const buildHeadersForJson = async () => {
    const headers = { "Content-Type": "application/json" };
    try {
      const authInstance = getAuth();
      const user = authInstance.currentUser;
      if (user) {
        try {
          const token = await user.getIdToken(true);
          if (token) headers["Authorization"] = `Bearer ${token}`;
        } catch (e) {
          console.debug("Could not get id token:", e?.message || e);
        }
      }
    } catch (e) {
      console.debug("Error while trying to attach auth token", e);
    }
    const adminKey = import.meta.env.VITE_ADMIN_KEY;
    if (adminKey) headers["x-admin-key"] = adminKey;
    return headers;
  };

  // similar but for FormData requests: DO NOT set Content-Type (browser will set it)
  const buildHeadersForForm = async () => {
    const headers = {};
    try {
      const authInstance = getAuth();
      const user = authInstance.currentUser;
      if (user) {
        try {
          const token = await user.getIdToken(true);
          if (token) headers["Authorization"] = `Bearer ${token}`;
        } catch (e) {
          console.debug("Could not get id token:", e?.message || e);
        }
      }
    } catch (e) {
      console.debug("Error while trying to attach auth token", e);
    }
    const adminKey = import.meta.env.VITE_ADMIN_KEY;
    if (adminKey) headers["x-admin-key"] = adminKey;
    return headers;
  };

  // fetch tasks assigned to the worker (no backend assignedTo filter assumed)
  const fetchTasks = async () => {
    if (!worker) return;
    try {
      const headers = await buildHeadersForJson();
      // first try a filtered endpoint if backend supports it (non-breaking)
      try {
        const resTry = await fetch(`${API_BASE}/issues?assignedTo=${encodeURIComponent(worker.email)}`, { headers });
        if (resTry.ok) {
          const data = await resTry.json();
          // backend may ignore assignedTo param; still we use fallback below if empty or not containing our tasks
          const filtered = Array.isArray(data) ? data.filter(i => (i.assignedWorkerEmail === worker.email)) : [];
          if (filtered.length > 0) {
            setTasks(filtered);
            return;
          }
          // else fallback to full fetch
        }
      } catch (e) {
        console.debug("filtered fetch failed (non-fatal):", e?.message || e);
      }

      // fallback: fetch all and filter locally
      const allRes = await fetch(`${API_BASE}/issues`, { headers });
      if (!allRes.ok) {
        const txt = await allRes.text().catch(()=>null);
        throw new Error(`Failed to fetch issues: ${allRes.status} ${txt}`);
      }
      const all = await allRes.json();
      const myTasks = Array.isArray(all) ? all.filter(
        (t) => (t.assignedWorkerEmail && t.assignedWorkerEmail.toLowerCase() === (worker.email || "").toLowerCase())
      ) : [];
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [worker]);

  // notify on newly arrived tasks (simple alert)
  useEffect(() => {
    const currentIds = new Set(tasks.map((t) => t._id));
    const prev = prevIdsRef.current;
    currentIds.forEach((id) => {
      if (!prev.has(id)) {
        const task = tasks.find((tt) => tt._id === id);
        if (task) {
          // small alert for now — replace with toast if desired
          alert(`New Task Assigned!\n${task.issueTitle || ""}\n${task.description || ""}`);
        }
      }
    });
    prevIdsRef.current = currentIds;
  }, [tasks]);

  const setBusy = (id, val) => setBusyMap((p) => ({ ...p, [id]: val }));

  // JSON update helper
  const updateTaskStatusJson = async (id, payload) => {
    try {
      setBusy(id, true);
      const headers = await buildHeadersForJson();
      const res = await fetch(`${API_BASE}/issues/${id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => null);
        throw new Error(`Server returned ${res.status} ${txt}`);
      }
      const updated = await res.json().catch(() => null);

      // update tasks optimistically
      if (payload.status && payload.status.toLowerCase() === "completed") {
        setTasks((prev) => prev.filter((t) => t._id !== id));
      } else {
        setTasks((prev) => prev.map((t) => (t._id === id ? { ...t, ...payload } : t)));
      }
      return updated;
    } catch (err) {
      console.error("Update failed:", err);
      throw err;
    } finally {
      setBusy(id, false);
    }
  };

  // FormData update helper for completion image
  const updateTaskStatusForm = async (id, formData) => {
    try {
      setBusy(id, true);
      const headers = await buildHeadersForForm(); // do NOT set content-type
      const res = await fetch(`${API_BASE}/issues/${id}`, {
        method: "PUT",
        headers,
        body: formData,
      });
      if (!res.ok) {
        const txt = await res.text().catch(()=>null);
        throw new Error(`Server returned ${res.status} ${txt}`);
      }
      const updated = await res.json().catch(()=>null);
      // On success remove task locally
      setTasks((prev) => prev.filter((t) => t._id !== id));
      return updated;
    } catch (err) {
      console.error("Form update failed:", err);
      throw err;
    } finally {
      setBusy(id, false);
    }
  };

  // Accept: mark In Progress
  const handleAccept = async (id) => {
    if (!worker) return alert("Please sign in as a worker.");
    const payload = {
      status: "In Progress",
      acceptedByEmail: worker.email,
      acceptedByName: worker.name,
    };
    try {
      await updateTaskStatusJson(id, payload);
      // optionally notify admin or UI
    } catch (e) {
      alert("Accept failed. Check console.");
    }
  };

  // Reject: keep Assigned but record rejection info
  const handleReject = async (id) => {
    if (!worker) return alert("Please sign in as a worker.");
    const payload = {
      status: "Assigned",
      rejectedByEmail: worker.email,
      rejectedByName: worker.name,
    };
    try {
      await updateTaskStatusJson(id, payload);
    } catch (e) {
      alert("Reject failed. Check console.");
    }
  };

  // Open completion modal (choose image)
  const openCompletionModal = (id) => {
    setCompletionTaskId(id);
    setCompletionFile(null);
    setCompletionModalOpen(true);
  };

  // Submit completion with image
  const submitCompletion = async () => {
    if (!worker) return alert("Please sign in as a worker.");
    if (!completionTaskId) return alert("Task missing.");
    if (!completionFile) return alert("Please choose an image before submitting.");

    setCompletionSubmitting(true);

    try {
      const fd = new FormData();
      fd.append("completionImage", completionFile);
      fd.append("status", "Completed");
      fd.append("completedByEmail", worker.email);
      fd.append("completedByName", worker.name);

      // your backend expects field "completionImage" (we added support in issues.js)
      await updateTaskStatusForm(completionTaskId, fd);

      setCompletionModalOpen(false);
      setCompletionFile(null);
      setCompletionTaskId(null);
      alert("Marked Completed — admin will be notified to review.");
    } catch (e) {
      console.error("Completion upload failed:", e);
      alert("Upload failed. See console for details.");
    } finally {
      setCompletionSubmitting(false);
    }
  };

  // simple cancel completion
  const cancelCompletion = () => {
    setCompletionModalOpen(false);
    setCompletionFile(null);
    setCompletionTaskId(null);
  };

  if (!worker && !loading) return <div style={{ padding: 20 }}>Please sign in as a worker (login with email & password).</div>;
  if (loading || !worker) return <div style={{ padding: 20 }}>Loading tasks...</div>;
  if (!tasks || tasks.length === 0) return <div style={{ padding: 20 }}>No assigned tasks at the moment.</div>;

  return (
    <div style={{ padding: 20 }}>
      <h2>Your Assigned Tasks — {worker.name} ({worker.email})</h2>
      <div style={{ display: "grid", gap: 12 }}>
        {tasks.map((t) => (
          <div key={t._id} style={{ border: "1px solid #ddd", padding: 12, borderRadius: 8, background: "#fff" }}>
            <h3 style={{ margin: 0 }}>{t.issueTitle || t.title || "Untitled"}</h3>
            <p style={{ margin: "6px 0" }}>{t.description}</p>
            <p style={{ margin: "6px 0" }}><strong>Area:</strong> {t.area}</p>
            <p style={{ margin: "6px 0" }}><strong>Status:</strong> {t.status}</p>
            {t.assignedWorkerName && <p style={{ margin: "6px 0" }}><strong>Assigned to:</strong> {t.assignedWorkerName} ({t.assignedWorkerEmail || "email unknown"})</p>}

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
                onClick={() => openCompletionModal(t._id)}
                disabled={!!busyMap[t._id] || t.status === "Completed"}
                style={{ padding: "8px 10px", borderRadius: 6, background: "#16a34a", color: "white", border: "none", cursor: "pointer" }}
              >
                {busyMap[t._id] ? "..." : "Mark Completed"}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Completion modal */}
      {completionModalOpen && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.45)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 10000
        }}>
          <div style={{ width: 420, background: "#fff", padding: 18, borderRadius: 8 }}>
            <h3 style={{ marginTop: 0 }}>Upload completion photo</h3>
            <p>Please upload a photo showing the completed work. This is required to mark the task completed.</p>

            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCompletionFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)}
            />

            <div style={{ marginTop: 14, display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={cancelCompletion} disabled={completionSubmitting} style={{ padding: "8px 12px", borderRadius: 6 }}>Cancel</button>
              <button
                onClick={submitCompletion}
                disabled={!completionFile || completionSubmitting}
                style={{ padding: "8px 12px", borderRadius: 6, background: "#16a34a", color: "#fff", border: "none" }}
              >
                {completionSubmitting ? "Uploading..." : "Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
