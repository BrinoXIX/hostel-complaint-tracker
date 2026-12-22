import axios from "axios";
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 30000,
});
api.interceptors.request.use((config) => {
  if (localStorage.token)
    config.headers.Authorization = "Bearer " + localStorage.token;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && err.config.url !== "/auth/login") {
      localStorage.removeItem("token");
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
