import {
  useEffect,
  useState,
} from "react";

import api from "../lib/api";
import { AuthContext } from "./authContextValue";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleSessionExpired = () => {
      setUser(null);
    };

    window.addEventListener("queueless:session-expired", handleSessionExpired);

    const restoreSession = async () => {
      const token = sessionStorage.getItem("queueless_token");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get("/auth/me");
        setUser(response.data.user);
        sessionStorage.setItem(
          "queueless_user",
          JSON.stringify(response.data.user)
        );
      } catch {
        sessionStorage.removeItem("queueless_token");
        sessionStorage.removeItem("queueless_user");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();

    return () => {
      window.removeEventListener("queueless:session-expired", handleSessionExpired);
    };
  }, []);

  const saveSession = (data) => {
    sessionStorage.setItem("queueless_token", data.token);
    sessionStorage.setItem("queueless_user", JSON.stringify(data.user));
    setUser(data.user);
  };

  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    saveSession(response.data);
    return response.data.user;
  };

  const register = async (details, accountType = "customer") => {
    const endpoint =
      accountType === "business_owner"
        ? "/auth/register-business-owner"
        : "/auth/register";

    const response = await api.post(endpoint, details);
    saveSession(response.data);
    return response.data.user;
  };

  const logout = () => {
    sessionStorage.removeItem("queueless_token");
    sessionStorage.removeItem("queueless_user");
    setUser(null);
  };

  const value = {
    user,
    loading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
