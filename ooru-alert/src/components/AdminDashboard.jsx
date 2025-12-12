// src/components/AdminDashboard.jsx
import React, { useEffect, useState, useRef } from "react";
import { getAuth } from "firebase/auth";
import { Pie, Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
  CategoryScale,
  LinearScale,
  BarElement,
} from "chart.js";
import "./AdminDashboard.css";
import AssignWorkerModal from "./AssignWorkerModal";

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function AdminDashboard() {
  const [issues, setIssues] = useState([]);
  const [filteredIssues, setFilteredIssues] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [assignIssueId, setAssignIssueId] = useState(null);
  const API_BASE = "http://localhost:5000/api";

  const prevStatusRef = useRef(new Map());

  // Build headers including firebase token and admin key
  const buildHeaders = async () => {
    const headers = { "Content-Type": "application/json" };
    try {
      const authInstance = getAuth();
      const user = authInstance.currentUser;
      if (user) {
        const token = await user.getIdToken(true);
        if (token) headers["Authorization"] = `Bearer ${token}`;
      }
    } catch (err) {
      console.warn("Could not get id token:", err);
    }
    const adminKey = import.meta.env.VITE_ADMIN_KEY;
    if (adminKey) headers["x-admin-key"] = adminKey;
    return headers;
  };

  // Fetch all issues from backend
  const fetchIssues = async () => {
    try {
      const res = await fetch(`${API_BASE}/issues`);
      if (!res.ok) {
        console.error("Failed to fetch issues:", res.status);
        return;
      }
      const data = await res.json();
      setIssues(data);
      // apply active filter
      if (statusFilter === "All") setFilteredIssues(data);
      else setFilteredIssues(data.filter((i) => i.status === statusFilter));
    } catch (err) {
      console.error("Error fetching issues:", err);
    }
  };

  useEffect(() => {
    fetchIssues();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll for updates and notify admin about In Progress / Completed changes
  useEffect(() => {
    let mounted = true;

    const checkUpdates = async () => {
      try {
        const res = await fetch(`${API_BASE}/issues`);
        if (!res.ok) return;
        const data = await res.json();
        if (!mounted) return;

        // Diff statuses
        const current = new Map(data.map((d) => [d._id, d.status]));
        const prev = prevStatusRef.current;

        for (const [id, status] of current.entries()) {
          const prevStatus = prev.get(id);
          if (!prevStatus && (status === "In Progress" || status === "Completed")) {
            const issue = data.find((x) => x._id === id);
            alert(`Update: "${issue.issueTitle || id}" is now ${status}`);
          } else if (prevStatus && prevStatus !== status) {
            const issue = data.find((x) => x._id === id);
            if (status === "In Progress" || status === "Completed") {
              alert(`Update: "${issue.issueTitle || id}" changed to ${status}`);
            }
          }
        }

        prevStatusRef.current = current;
        // update UI lists if changed
        setIssues(data);
        if (statusFilter === "All") setFilteredIssues(data);
        else setFilteredIssues(data.filter((i) => i.status === statusFilter));
      } catch (err) {
        console.warn("Admin update poll failed", err);
      }
    };

    checkUpdates();
    const t = setInterval(checkUpdates, 10000);
    return () => {
      mounted = false;
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [API_BASE, statusFilter]);

  // Robust status change helper (used by admin)
  const handleStatusChange = async (id, newStatus) => {
    try {
      const headers = await buildHeaders();

      const res = await fetch(`${API_BASE}/issues/${id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ status: newStatus }),
      });

      const contentType = res.headers.get("content-type") || "";
      const body = contentType.includes("application/json") ? await res.json().catch(() => null) : await res.text().catch(() => null);

      if (!res.ok) {
        console.error("Status update failed:", res.status, body);
        return;
      }

      // update only the affected issue locally
      setIssues((prev) => prev.map((i) => (i._id === id ? { ...i, status: newStatus } : i)));
      setFilteredIssues((prev) => prev.map((i) => (i._id === id ? { ...i, status: newStatus } : i)));
      console.log("Status updated:", id, newStatus, body);
    } catch (err) {
      console.error("Error updating issue:", err);
      alert("Failed to update issue status. See console.");
    }
  };

  // Open assign modal
  const openAssignModal = (issueId) => {
    setAssignIssueId(issueId);
    setAssignModalOpen(true);
  };

  // onAssigned receives (issueId, { assignedWorkerId, assignedWorkerName })
  const onAssigned = (issueIdParam, { assignedWorkerId, assignedWorkerName }) => {
    // Update only the specific issue in local state
    setIssues((prev) =>
      prev.map((i) =>
        i._id === issueIdParam ? { ...i, assignedWorkerId, assignedWorkerName, status: "Assigned" } : i
      )
    );
    setFilteredIssues((prev) =>
      prev.map((i) =>
        i._id === issueIdParam ? { ...i, assignedWorkerId, assignedWorkerName, status: "Assigned" } : i
      )
    );
    setAssignModalOpen(false);
  };

  // Filter handler
  const handleFilterChange = (status) => {
    setStatusFilter(status);
    if (status === "All") setFilteredIssues(issues);
    else setFilteredIssues(issues.filter((i) => i.status === status));
  };

  // Charts
  const departmentCounts = issues.reduce((acc, issue) => {
    acc[issue.department] = (acc[issue.department] || 0) + 1;
    return acc;
  }, {});
  const pieData = {
    labels: Object.keys(departmentCounts),
    datasets: [{ data: Object.values(departmentCounts), backgroundColor: ["#4CAF50", "#FF9800", "#2196F3", "#F44336", "#9C27B0"] }],
  };

  const statusCounts = {
    Resolved: issues.filter((i) => i.status === "Resolved").length,
    "In Progress": issues.filter((i) => i.status === "In Progress").length,
    Unresolved: issues.filter((i) => i.status === "Unresolved").length,
    Assigned: issues.filter((i) => i.status === "Assigned").length,
    Closed: issues.filter((i) => i.status === "Closed").length,
  };
  const barData = {
    labels: Object.keys(statusCounts),
    datasets: [{ label: "Issue Status", data: Object.values(statusCounts), backgroundColor: ["#4CAF50", "#FFC107", "#F44336", "#2196F3", "#6c757d"] }],
  };

  return (
    <div className="admin-dashboard">
      <h1>Admin Dashboard</h1>

      <div className="charts">
        <div className="chart-card">
          <h3>Department-wise Issues</h3>
          <Pie data={pieData} />
        </div>

        <div className="chart-card">
          <h3>Status Overview</h3>
          <Bar data={barData} />
        </div>
      </div>

      <div className="filter-section">
        <label>Filter by Status:</label>
        <select value={statusFilter} onChange={(e) => handleFilterChange(e.target.value)}>
          <option value="All">All</option>
          <option value="Resolved">Resolved</option>
          <option value="In Progress">In Progress</option>
          <option value="Unresolved">Unresolved</option>
          <option value="Assigned">Assigned</option>
          <option value="Closed">Closed</option>
        </select>
      </div>

      <div className="issues-list">
        {filteredIssues.map((issue) => (
          <div className="issue-card" key={issue._id}>
            {issue.imageUrl && <img src={issue.imageUrl} alt="Issue" />}

            <div className="issue-info">
              <h4>{issue.issueTitle}</h4>
              <p><strong>Department:</strong> {issue.department}</p>
              <p><strong>Area:</strong> {issue.area}</p>
              <p><strong>Description:</strong> {issue.description}</p>
              <p><strong>Status:</strong> {issue.status}</p>

              {issue.assignedWorkerName && (
                <p><strong>Assigned to:</strong> {issue.assignedWorkerName} {issue.assignedWorkerId ? `(${issue.assignedWorkerId})` : ""}</p>
              )}

              <div className="actions">
                <button onClick={() => handleStatusChange(issue._id, "Resolved")}>Mark Resolved</button>
                <button onClick={() => handleStatusChange(issue._id, "In Progress")}>Mark In Progress</button>
                <button onClick={() => handleStatusChange(issue._id, "Unresolved")}>Mark Unresolved</button>

                <button
                  onClick={() => openAssignModal(issue._id)}
                  style={{
                    backgroundColor: "#1e88e5",
                    color: "white",
                    border: "none",
                    padding: "8px 12px",
                    borderRadius: 6,
                  }}
                >
                  Assign
                </button>

                <button
                  onClick={() => handleStatusChange(issue._id, "Closed")}
                  style={{
                    backgroundColor: "#f44336",
                    color: "white",
                    border: "none",
                    padding: "8px 12px",
                    borderRadius: 6,
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <AssignWorkerModal
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        issueId={assignIssueId}
        onAssigned={onAssigned}
        API_BASE={API_BASE}
      />
    </div>
  );
}
