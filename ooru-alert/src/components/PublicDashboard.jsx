import React, { useEffect, useState } from "react";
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
import "../Dashboard.css";

// register required ChartJS components once
ChartJS.register(ArcElement, Tooltip, Legend, CategoryScale, LinearScale, BarElement);

export default function PublicDashboard() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchIssues();
  }, []);

  const fetchIssues = async () => {
    try {
      setLoading(true);
      const res = await fetch("http://localhost:5000/api/issues");
      const data = await res.json();
      console.log("Fetched issues:", data.length, data.slice(0, 3));
      setIssues(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching issues:", err);
      setIssues([]);
    } finally {
      setLoading(false);
    }
  };

  // --- Department Wise (Pie) ---
  // helper: map category -> department (same logic as backend)
function mapCategoryToDepartment(category) {
  if (!category) return "Others";
  const c = category.toString().toLowerCase();
  if (c.includes("road") || c.includes("pothole")) return "BBMP";
  if (c.includes("water") || c.includes("leak")) return "BWSSB";
  if (c.includes("power") || c.includes("electric")) return "BESCOM";
  if (c.includes("safety") || c.includes("crime")) return "Safety";
  return "Others";
}

// compute department counts defensively
const departmentCounts = issues.reduce((acc, issue) => {
  // use existing department if present, otherwise derive from category
  const dept = (issue.department && issue.department.toString().trim()) || mapCategoryToDepartment(issue.category);
  acc[dept] = (acc[dept] || 0) + 1;
  return acc;
}, {});

// Debug: see what departments we actually have
console.log("distinct departments:", Object.keys(departmentCounts), "counts:", departmentCounts);

// prepare pie data: stable ordering
const labels = Object.keys(departmentCounts).sort(); // sort optional
const values = labels.map((lbl) => departmentCounts[lbl] || 0);

const pieData = {
  labels,
  datasets: [
    {
      data: values,
      backgroundColor: ["#4CAF50", "#FF9800", "#2196F3", "#F44336", "#9C27B0", "#8A2BE2", "#00BCD4"].slice(0, labels.length),
      borderColor: "#fff",
      borderWidth: 1,
    },
  ],
};

const pieOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: "bottom" },
    tooltip: { enabled: true },
  },
};

// render only if there is at least one non-zero slice
const pieHasData = values.some((n) => Number(n) > 0);

  // --- Area Wise (Bar) ---
  const areaCounts = {};
  issues.forEach((i) => {
    if (i.area) areaCounts[i.area] = (areaCounts[i.area] || 0) + 1;
  });

  const areaData = {
    labels: Object.keys(areaCounts),
    datasets: [
      {
        label: "Issues Reported",
        data: Object.values(areaCounts),
        backgroundColor: "#1cc88a",
      },
    ],
  };

  // --- Status Wise (Bar) ---
  const statuses = ["Resolved", "Unresolved", "In Progress"];
  const statusCounts = statuses.map((s) => issues.filter((i) => i.status === s).length);

  const statusData = {
    labels: statuses,
    datasets: [
      {
        label: "Issue Status",
        data: statusCounts,
        backgroundColor: ["#36b9cc", "#e74a3b", "#f6c23e"],
      },
    ],
  };

  // helper: check if pie has any non-zero slice
  // const pieHasData = departmentCounts.some((n) => Number(n) > 0);

  return (
    <div className="public-dashboard-container">
      <h2 className="dashboard-title">📊 ಊರುPublic Community</h2>
      <p className="dashboard-subtext">Real-time insights from your ooru’s reports.</p>

      <div className="charts-grid">
        <div className="chart-card" style={{ minHeight: 300, position: "relative" }}>
          <h3>Department-wise Issues</h3>

          {loading ? (
            <p>Loading...</p>
          ) : !pieHasData ? (
            <p>No department data to display.</p>
          ) : (
            // limit the canvas height so responsive works reliably
            <div style={{ height: 240 }}>
              <Pie data={pieData} options={pieOptions} />
            </div>
          )}
        </div>

        <div className="chart-card" style={{ minHeight: 300 }}>
          <h3>Area-wise Reports</h3>
          <div style={{ height: 240 }}>
            <Bar data={areaData} />
          </div>
        </div>

        <div className="chart-card" style={{ minHeight: 300 }}>
          <h3>Status Overview</h3>
          <div style={{ height: 240 }}>
            <Bar data={statusData} />
          </div>
        </div>
      </div>

      <div className="issues-list">
        <h3>All Reported Issues</h3>
        <div className="issues-grid">
          {issues.length === 0 ? (
            <p>No issues reported yet.</p>
          ) : (
            issues.map((issue) => (
              <div key={issue._id} className="issue-card">
                {issue.image && (
                  <img
                    src={`http://localhost:5000/uploads/${issue.image}`}
                    alt="Issue"
                    className="issue-image"
                  />
                )}
                <div className="issue-details">
                  <h4>{issue.title}</h4>
                  <p>{issue.description}</p>
                  <p>
                    <strong>Area:</strong> {issue.area}
                  </p>
                  <p>
                    <strong>Category:</strong> {issue.category}
                  </p>
                  <span
                    className={`status-badge ${
                      issue.status === "Resolved"
                        ? "resolved"
                        : issue.status === "In Progress"
                        ? "progress"
                        : "pending"
                    }`}
                  >
                    {issue.status || "Unresolved"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
