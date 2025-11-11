import React, { useEffect, useState } from "react";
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

ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function AdminDashboard() {
  const [issues, setIssues] = useState([]);
  const [filteredIssues, setFilteredIssues] = useState([]);
  const [statusFilter, setStatusFilter] = useState("All");
  const API_BASE = "http://localhost:5000/api"; // adjust port if needed

  // fetch issues from backend
  useEffect(() => {
    const fetchIssues = async () => {
      try {
        const res = await fetch(`${API_BASE}/issues`);
        const data = await res.json();
        setIssues(data);
        setFilteredIssues(data);
      } catch (err) {
        console.error("Error fetching issues:", err);
      }
    };
    fetchIssues();
  }, []);

  // Debug helper to print a fresh Firebase ID token to console.
  // Only for local/dev testing — remove before production.
  useEffect(() => {
    window.getIdTokenFromConsole = async () => {
      try {
        const authInstance = getAuth();
        const user = authInstance.currentUser;
        if (!user) {
          console.warn("No user logged in (auth.currentUser is null). Make sure you are logged in.");
          return null;
        }
        // Force refresh so you get a fresh token
        const token = await user.getIdToken(true);
        console.log("Firebase ID Token (copy this):", token);
        return token;
      } catch (err) {
        console.error("Error getting ID token:", err);
        return null;
      }
    };
  
    // cleanup when component unmounts
    return () => {
      try { delete window.getIdTokenFromConsole; } catch (e) {}
    };
  }, []);

  // update issue status
  const handleStatusChange = async (id, newStatus) => {
    try {
      await fetch(`${API_BASE}/issues/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      setIssues((prev) =>
        prev.map((i) => (i._id === id ? { ...i, status: newStatus } : i))
      );
    } catch (err) {
      console.error("Error updating issue:", err);
    }
  };

  // filter logic
  const handleFilterChange = (status) => {
    setStatusFilter(status);
    if (status === "All") setFilteredIssues(issues);
    else setFilteredIssues(issues.filter((i) => i.status === status));
  };

  // Pie chart - Department wise
  const departmentCounts = issues.reduce((acc, issue) => {
    acc[issue.department] = (acc[issue.department] || 0) + 1;
    return acc;
  }, {});
  const pieData = {
    labels: Object.keys(departmentCounts),
    datasets: [
      {
        data: Object.values(departmentCounts),
        backgroundColor: ["#4CAF50", "#FF9800", "#2196F3", "#F44336", "#9C27B0"],
      },
    ],
  };

  // Bar chart - Status distribution
  const statusCounts = {
    Resolved: issues.filter((i) => i.status === "Resolved").length,
    "In Progress": issues.filter((i) => i.status === "In Progress").length,
    Unresolved: issues.filter((i) => i.status === "Unresolved").length,
  };
  const barData = {
    labels: ["Resolved", "In Progress", "Unresolved"],
    datasets: [
      {
        label: "Issue Status",
        data: Object.values(statusCounts),
        backgroundColor: ["#4CAF50", "#FFC107", "#F44336"],
      },
    ],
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
        <label>Filter by Status: </label>
        <select value={statusFilter} onChange={(e) => handleFilterChange(e.target.value)}>
          <option value="All">All</option>
          <option value="Resolved">Resolved</option>
          <option value="In Progress">In Progress</option>
          <option value="Unresolved">Unresolved</option>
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

              <div className="actions">
                <button onClick={() => handleStatusChange(issue._id, "Resolved")}>Mark Resolved</button>
                <button onClick={() => handleStatusChange(issue._id, "In Progress")}>Mark In Progress</button>
                <button onClick={() => handleStatusChange(issue._id, "Unresolved")}>Mark Unresolved</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
