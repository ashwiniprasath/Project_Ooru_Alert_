// src/hooks/useUserRole.js
import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "../firebase";

export default function useUserRole() {
  const [role, setRole] = useState(null);
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    const user = auth.currentUser;
    if (!user) {
      setRole(null);
      setLoadingRole(false);
      return;
    }

    const ref = doc(db, "users", user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) setRole(snap.data().role || null);
        else setRole(null);
        setLoadingRole(false);
      },
      (err) => {
        console.error("useUserRole - snapshot error:", err);
        setRole(null);
        setLoadingRole(false);
      }
    );

    return () => unsub();
  }, [auth.currentUser]);

  return { role, loadingRole };
}
