import { ENV } from '../../config/env';
import { auth } from '../../config/firebase';

export interface ApiResponse<T = any> {
  ok: boolean;
  data?: T;
  error?: string;
  status: number;
}

export const apiClient = {
  async get<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('GET', endpoint);
  },

  async post<T = any>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>('POST', endpoint, body);
  },

  async put<T = any>(endpoint: string, body?: any): Promise<ApiResponse<T>> {
    return this.request<T>('PUT', endpoint, body);
  },

  async delete<T = any>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>('DELETE', endpoint);
  },

  async request<T = any>(method: string, endpoint: string, body?: any): Promise<ApiResponse<T>> {
    const url = `${ENV.API_URL}${endpoint.startsWith('/') ? endpoint : '/' + endpoint}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    try {
      const currentUser = auth.currentUser;
      if (currentUser) {
        const idToken = await currentUser.getIdToken();
        headers['Authorization'] = `Bearer ${idToken}`;
      }

      const options: RequestInit = {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined
      };

      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          error: data.error || data.message || `Request failed with status ${res.status}`
        };
      }

      return {
        ok: true,
        status: res.status,
        data
      };
    } catch (err: any) {
      console.error(`API Error [${method} ${endpoint}]:`, err);
      return {
        ok: false,
        status: 0,
        error: err.message || 'Network request failed'
      };
    }
  }
};
