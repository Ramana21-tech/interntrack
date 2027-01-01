import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { format } from "date-fns";

const AuthContext = createContext();

const api = async (url, method = "GET", body) => {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
};

const time = (value) => (value ? format(new Date(value), "hh:mm a") : "N/A");

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [internList, setInternList] = useState([]);
  const [records, setRecords] = useState([]);

  useEffect(() => {
    api("/api/auth/me")
      .then(({ user }) => setCurrentUser(user))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const refresh = useCallback(async () => {
    if (!currentUser) return;
    try {
      if (currentUser.role === "admin") setInternList(await api("/api/interns"));
      setRecords(await api("/api/attendance"));
    } catch (err) {
      alert(err.message);
    }
  }, [currentUser]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = async (email, password) => {
    try {
      const { user } = await api("/api/auth/login", "POST", { email, password });
      localStorage.setItem("loginTime", new Date().toISOString());
      setCurrentUser(user);
      return { success: true, role: user.role };
    } catch (err) {
      return { success: false, error: err.message };
    }
  };

  const logout = async () => {
    await api("/api/auth/logout", "POST").catch(() => {});
    setCurrentUser(null);
    setInternList([]);
    setRecords([]);
  };

  const addIntern = async (intern) => {
    await api("/api/interns", "POST", intern);
    await refresh();
  };

  const removeIntern = async (id) => {
    try {
      await api(`/api/interns?id=${id}`, "DELETE");
      await refresh();
    } catch (err) {
      alert(err.message);
    }
  };

  const attend = async (action, work) => {
    try {
      await api("/api/attendance", "POST", { action, work });
      await refresh();
      return true;
    } catch (err) {
      alert(err.message);
      return false;
    }
  };

  const allLogs = records
    .filter((r) => r.work)
    .map((r) => ({
      internId: r.internId,
      date: format(new Date(r.createdAt), "dd MMM yyyy"),
      clockIn: time(r.clockIn),
      clockOut: time(r.clockOut),
      work: r.work,
    }));

  const storedTime = localStorage.getItem("loginTime");

  if (!ready) return null;

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loginTime: storedTime ? new Date(storedTime) : null,
        login,
        logout,
        internList,
        addIntern,
        removeIntern,
        allLogs,
        latestRecord: records[0],
        attend,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
