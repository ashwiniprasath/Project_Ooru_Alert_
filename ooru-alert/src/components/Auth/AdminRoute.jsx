import React, { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { auth, db } from "../../firebase";

export default function AdminRoute({ children }) {
  const [isAdmin, setIsAdmin] = useState(null);

  useEffect(() => {
    const fetchRole = async () => {
      const user = auth.currentUser;
      if (!user) return setIsAdmin(false);
      const docSnap = await getDoc(doc(db, "users", user.uid));
      setIsAdmin(docSnap.exists() && docSnap.data().role === "admin");
    };
    fetchRole();
  }, []);

  if (isAdmin === null) return <p>Loading...</p>;
  return isAdmin ? children : <Navigate to="/admin-login" />;
}
