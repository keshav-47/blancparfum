import axios from "axios";
import { BASE_URL } from "@/config/api";

localStorage.removeItem("auth_token");

const apiClient = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Track if we're already refreshing to avoid duplicate refresh calls.
let isRefreshing = false;
let failedQueue: Array<{ resolve: () => void; reject: (err: unknown) => void }> = [];

const processQueue = (error: unknown) => {
  failedQueue.forEach((p) => {
    if (error) p.reject(error);
    else p.resolve();
  });
  failedQueue = [];
};

/**
 * True only when the server itself refused the session. A timeout, a network
 * failure or a server error says nothing about whether the user is signed in.
 */
export const isSessionGone = (error: unknown) =>
  axios.isAxiosError(error) && error.response?.status === 401;

const isRefreshRequest = (url?: string) => Boolean(url?.includes("/auth/refresh"));
const isAuthRequest = (url?: string) => Boolean(url?.includes("/auth/") && !url.includes("/auth/logout"));

const refreshSession = async () => {
  const legacyRefreshToken = localStorage.getItem("refresh_token");
  try {
    await axios.post(
      `${BASE_URL}/auth/refresh`,
      legacyRefreshToken ? { refreshToken: legacyRefreshToken } : undefined,
      { withCredentials: true }
    );
  } finally {
    localStorage.removeItem("refresh_token");
  }
};

// Response interceptor - unwrap ApiResponse, auto-refresh cookie auth on 401.
apiClient.interceptors.response.use(
  (response) => {
    if (response.data && typeof response.data === "object" && "success" in response.data && "data" in response.data) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isRefreshRequest(originalRequest.url) &&
      !isAuthRequest(originalRequest.url)
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: () => resolve(apiClient(originalRequest)),
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await refreshSession();
        processQueue(null);
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        // Forget the remembered user only when the server refused to renew. If
        // the renewal merely failed to get through, the session may still be
        // good, and forgetting the user would stop every later page load from
        // checking it.
        if (isSessionGone(refreshError)) localStorage.removeItem("auth_user");
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default apiClient;
