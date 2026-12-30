import axios from "axios";
// Discard the old shared login. Its owner cannot be inferred for any one tab.
localStorage.removeItem("token");
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 30000,
});
api.interceptors.request.use((config) => {
  if (sessionStorage.token)
    config.headers.Authorization = "Bearer " + sessionStorage.token;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && err.config.url !== "/auth/login") {
      sessionStorage.removeItem("token");
      location.replace("/login");
    }
    return Promise.reject(err);
  },
);
export function errorText(err) {
  const data = err.response?.data,
    issue = data?.errors?.[0];
  return issue
    ? [issue.path?.join("."), issue.message].filter(Boolean).join(" — ")
    : data?.message || "Cannot connect to the server. Please try again.";
}
export const statuses = ["Open", "In Progress", "Fixed"];
