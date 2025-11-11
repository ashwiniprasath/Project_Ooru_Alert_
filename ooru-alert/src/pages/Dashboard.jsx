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
    "Indiranagar",
    "Koramangala",
    "Jayanagar",
    "Whitefield",
    "HSR Layout",
    "BTM Layout",
    "Rajajinagar",
    "Malleshwaram",
    "Hebbal",
    "Banashankari",
    "Marathahalli",
    "Yelahanka",
    "Ulsoor",
    "KR Puram",
    "Basavanagudi",
    "Electronic City",
    "Vijayanagar",
    "JP Nagar",
    "RT Nagar",
    "Frazer Town",
    "Shivajinagar",
  ];

  useEffect(() => {
    const user = auth.currentUser;
    if (user) {
      setUserName(user.displayName || "User");
      fetchTickets(user.uid);
    }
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


  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;
    setIssue({
      ...issue,
      [name]:
        type === "file" ? files[0] : type === "checkbox" ? checked : value,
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
    for (const key in issue) formData.append(key, issue[key]);
    if (!issue.anonymous) formData.append("userId", user.uid);
    formData.append("name", issue.anonymous ? "Anonymous" : userName);

    try {
      let idToken = null;
      if (auth.currentUser) {
        idToken = await auth.currentUser.getIdToken(/* forceRefresh */ true);
      }

      // then
      const headers = {};
      if (idToken) headers["Authorization"] = `Bearer ${idToken}`;

      const response = await fetch("http://localhost:5000/api/issues", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) throw new Error("Failed to submit issue");

      alert("✅ Issue reported successfully!");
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
      alert("❌ Something went wrong. Please try again.");
    }
  };

  const fetchTickets = async (userId) => {
  // ensure tickets state resets while loading
  setTickets([]);
  if (!userId) return;

  try {
    // get current user and idToken (if available)
    const currentUser = auth.currentUser;
    let headers = {};

    if (currentUser) {
      // get a fresh token
      const idToken = await currentUser.getIdToken(true);
      headers["Authorization"] = `Bearer ${idToken}`;
    } else {
      // No logged-in user -> cannot fetch user tickets
      console.warn("fetchTickets: no authenticated user");
      setTickets([]); // ensure tickets is an array
      return;
    }

    const res = await fetch(`http://localhost:5000/api/issues/user/${userId}`, {
      method: "GET",
      headers,
    });

    if (res.status === 401 || res.status === 403) {
      // explicit user feedback for auth problems
      console.warn("fetchTickets: unauthorized. Server responded with", res.status);
      setTickets([]);
      return;
    }

    if (!res.ok) {
      // attempt to parse error body
      const text = await res.text();
      console.error("fetchTickets: server error:", text || res.statusText);
      setTickets([]);
      return;
    }

    const data = await res.json();
    // ensure data is an array before setting state
    if (Array.isArray(data)) {
      setTickets(data);
    } else {
      console.warn("fetchTickets: expected array, received:", data);
      setTickets([]);
    }
  } catch (err) {
    console.error("Error fetching tickets:", err);
    setTickets([]); // keep UI stable
  }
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
              <option>Safety Concern</option>
              <option>Other</option>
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

            {/* ✅ New Area Field */}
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
              <option>Urgent</option>
            </select>

            <label>Upload Image / Video</label>
            <input
              type="file"
              name="image"
              onChange={handleChange}
              accept="image/*,video/*"
            />

            <div className="checkbox-container">
              <input
                type="checkbox"
                name="anonymous"
                checked={issue.anonymous}
                onChange={handleChange}
              />
              <label>Report Anonymously</label>
            </div>

            <button type="submit" className="submit-btn">
              Submit Report
            </button>
          </form>
        )}

        {activeTab === "tickets" && (
          <div className="tickets-container">
            {tickets.length === 0 ? (
              <p className="no-tickets">No tickets found yet.</p>
            ) : (
              tickets.map((ticket) => (
                <div key={ticket._id} className="ticket-card">
                  <h3>{ticket.title}</h3>
                  <p>{ticket.description}</p>
                  <div className="ticket-footer">
                    <span>📍 {ticket.area}</span>
                    <span
                      className={`status ${
                        ticket.status === "Resolved"
                          ? "resolved"
                          : ticket.status === "Pending"
                          ? "pending"
                          : ""
                      }`}
                    >
                      {ticket.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
