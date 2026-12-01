import axios from "axios";

// One shared axios instance for the whole app (analogy: a typed HttpClient
// registered in DI with a BaseAddress). Override with VITE_API_URL in UI/.env.
export const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8001";

const api = axios.create({ baseURL: API_URL });

// Attach the JWT to every request automatically (analogy: a DelegatingHandler)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Expired / invalid token: clear the session and go back to the login page
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const isLogin = error.config?.url?.includes("/api/auth/login");
    if (error.response?.status === 401 && !isLogin) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.assign("/login?expired=1");
    }
    return Promise.reject(error);
  },
);

/** Turn any axios error into a message a person can read. */
export function errorMessage(err, fallback = "Something went wrong") {
  if (!err?.response) return "Unable to reach the server. Is the API running?";
  const detail = err.response.data?.detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail.length) {
    // Pydantic validation errors: [{loc: [...], msg: "..."}]
    return detail
      .map((d) => {
        const field = d.loc?.filter((p) => p !== "body").join(".");
        const msg = (d.msg || "").replace(/^Value error, /, "");
        return field ? `${field}: ${msg}` : msg;
      })
      .join("; ");
  }
  return fallback;
}

export default api;
