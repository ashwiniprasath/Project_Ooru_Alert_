import React, { useState, useEffect } from "react";
import { auth } from "../firebase";
import "../Dashboard.css";
import { getAuth } from "firebase/auth";

export default function UserDashboard() {
  const [userName, setUserName] = useState("");
  const [activeTab, setActiveTab] = useState("report");
  const [tickets, setTickets] = useState([]);
  const [issue, setIssue] = useState({
    title: "",
    description: "",
    category: "",
    address: "",
    landmark: "",
    pincode: "",
    area: "",
    severity: "",
    image: null,
    anonymous: false,
  });

  const bangaloreAreas = [
    "Indiranagar", "Koramangala", "Jayanagar", "Whitefield", "HSR Layout",
    "BTM Layout", "Rajajinagar", "Malleshwaram", "Hebbal", "Banashankari",
    "Marathahalli", "Yelahanka", "Ulsoor", "KR Puram", "Basavanagudi",
    "Electronic City", "Vijayanagar", "JP Nagar", "RT Nagar", "Frazer Town",
    "Shivajinagar",
  ];

  useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      setUserName(user.displayName || "User");
      fetchTickets(user.uid);
    }
  }, []);

  // debug helper
  useEffect(() => {
    window.getIdTokenFromConsole = async () => {
      try {
        const authInstance = getAuth();
        const user = authInstance.currentUser;
        if (!user) return console.warn("No logged-in user.");

        const token = await user.getIdToken(true);
        console.log("Firebase ID Token:", token);
        return token;
      } catch (err) {
        console.error("Error getting ID token:", err);
      }
    };
    return () => {
      try {
        delete window.getIdTokenFromConsole;
      } catch {}
    };
  }, []);

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    setIssue({
      ...issue,
      [name]: type === "file" ? files[0] : type === "checkbox" ? checked : value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const user = auth.currentUser;

    if (!user && !issue.anonymous) {
      alert("Please log in to report an issue.");
      return;
    }

    const formData = new FormData();

    for (const key in issue) {
      formData.append(key, issue[key]);
    }

    if (!issue.anonymous) {
      formData.append("userId", user.uid);
      formData.append("name", userName);
      formData.append("email", user.email);
    } else {
      formData.append("name", "Anonymous");
    }

    try {
      const res = await fetch("http://localhost:5000/api/issues", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) throw new Error("Failed to submit issue");

      alert("✅ Issue reported successfully!");

      // reset form
      setIssue({
        title: "",
        description: "",
        category: "",
        address: "",
        landmark: "",
        pincode: "",
        area: "",
        severity: "",
        image: null,
        anonymous: false,
      });

      fetchTickets(user?.uid);
    } catch (err) {
      console.error(err);
      alert("❌ Something went wrong. Try again.");
    }
  };

  const fetchTickets = async (userId) => {
    setTickets([]);
    if (!userId) return;

    try {
      const currentUser = auth.currentUser;
      let headers = {};

      if (currentUser) {
        const idToken = await currentUser.getIdToken(true);
        headers["Authorization"] = `Bearer ${idToken}`;
      }

      const res = await fetch(
        `http://localhost:5000/api/issues/user/${userId}`,
        {
          method: "GET",
          headers,
        }
      );

      if (!res.ok) {
        setTickets([]);
        return;
      }

      const data = await res.json();
      // support both: direct array OR { tickets: [...] }
      const parsed = Array.isArray(data) ? data : Array.isArray(data.tickets) ? data.tickets : [];
      setTickets(parsed);
    } catch (err) {
      console.error("Error fetching tickets:", err);
      setTickets([]);
    }
  };

  // Render status string, preferring assigned worker info when available
  const renderStatus = (t) => {
    const workerName = t.assignedWorkerName || (t.assignedWorker && t.assignedWorker.name) || null;
    const workerEmail = t.assignedWorkerEmail || (t.assignedWorker && t.assignedWorker.email) || null;
    const statusRaw = (t.status || "").toString();

    if (workerName || workerEmail) {
      const namePart = workerName ? workerName : "Worker";
      const emailPart = workerEmail ? ` (${workerEmail})` : "";
      return `Assigned — ${namePart}${emailPart}`;
    }

    if (statusRaw) {
      // pretty-format status (capitalize first letter)
      return statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
    }

    return "Open";
  };

  return (
    <div className="dashboard-container">
      <div className="dashboard-card">
        <h2 className="dashboard-title">Hello, {userName}! 👋</h2>
        <p className="dashboard-subtext">
          Manage your reports and stay updated with your ooru.
        </p>

        <div className="tab-switch">
          <button
            onClick={() => setActiveTab("report")}
            className={`tab-btn ${activeTab === "report" ? "active" : ""}`}
          >
            📝 Report Issue
          </button>
          <button
            onClick={() => setActiveTab("tickets")}
            className={`tab-btn ${activeTab === "tickets" ? "active" : ""}`}
          >
            🎫 My Tickets
          </button>
        </div>

        {/* ===================== REPORT ISSUE TAB ===================== */}
        {activeTab === "report" && (
          <form onSubmit={handleSubmit} className="report-form">
            <label>Issue Title</label>
            <input
              type="text"
              name="title"
              value={issue.title}
              onChange={handleChange}
              placeholder="e.g. Streetlight not working"
              required
            />

            <label>Description</label>
            <textarea
              name="description"
              value={issue.description}
              onChange={handleChange}
              placeholder="Explain the issue in detail..."
              rows="4"
              required
            ></textarea>

            <label>Category</label>
            <select
              name="category"
              value={issue.category}
              onChange={handleChange}
              required
            >
              <option value="">Select Category</option>
              <option>Road Damage</option>
              <option>Water Leakage</option>
              <option>Power Outage</option>
              <option>Waste Management</option>
            </select>

            <div className="grid">
              <div>
                <label>Address</label>
                <input
                  type="text"
                  name="address"
                  value={issue.address}
                  onChange={handleChange}
                  required
                />
              </div>

              <div>
                <label>Landmark</label>
                <input
                  type="text"
                  name="landmark"
                  value={issue.landmark}
                  onChange={handleChange}
                />
              </div>

              <div>
                <label>Pincode</label>
                <input
                  type="number"
                  name="pincode"
                  value={issue.pincode}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <label>Area</label>
            <select
              name="area"
              value={issue.area}
              onChange={handleChange}
              required
            >
              <option value="">Select Area</option>
              {bangaloreAreas.map((area, i) => (
                <option key={i} value={area}>
                  {area}
                </option>
              ))}
            </select>

            <label>Severity</label>
            <select
              name="severity"
              value={issue.severity}
              onChange={handleChange}
              required
            >
              <option value="">Select Severity</option>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>

            <label>Upload Image (optional)</label>
            <input
              type="file"
              name="image"
              accept="image/*"
              onChange={handleChange}
            />

            <label className="checkbox-row">
              <input
                type="checkbox"
                name="anonymous"
                checked={issue.anonymous}
                onChange={handleChange}
              />
              Submit as Anonymous
            </label>

            <button type="submit" className="submit-btn">
              Submit Issue
            </button>
          </form>
        )}

        {/* ===================== TICKETS TAB ===================== */}
        {activeTab === "tickets" && (
          <div className="ticket-list">
            {tickets.length === 0 ? (
              <p>No tickets found.</p>
            ) : (
              tickets.map((t, index) => (
                <div key={index} className="ticket-card">
                  <h3>{t.title}</h3>

                  <p>
                    <strong>Status:</strong> {renderStatus(t)}
                  </p>

                  <p>{t.description}</p>

                  {/* additional assigned block for clarity */}
                  {(t.assignedWorkerName || t.assignedWorkerEmail || (t.assignedWorker && (t.assignedWorker.name || t.assignedWorker.email))) && (
                    <div style={{ marginTop: 8 }}>
                      <small>Assigned to:</small>
                      <div>
                        <strong>{t.assignedWorkerName || (t.assignedWorker && t.assignedWorker.name) || "Worker"}</strong>
                        {(t.assignedWorkerEmail || (t.assignedWorker && t.assignedWorker.email)) && (
                          <span style={{ marginLeft: 8 }}>
                            ({t.assignedWorkerEmail || t.assignedWorker.email})
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
