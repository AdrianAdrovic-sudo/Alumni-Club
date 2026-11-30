// frontend/src/services/api.ts
import axios from "axios";

// IMPORTANT:
// VITE_API_URL must be something like: http://localhost:4000
// NOT http://localhost:4000/api
const API_BASE_URL = `${import.meta.env.VITE_API_URL}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
});

// Add token and language to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const language = localStorage.getItem("language") || "me";
  config.headers["Accept-Language"] = language;
  return config;
});

// Istekao/nevažeći token: odjavi korisnika i vrati na login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const url: string = error?.config?.url || "";
    if (error?.response?.status === 401 && !url.includes("/auth/login")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;
