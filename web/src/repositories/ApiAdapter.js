const TOKEN_KEY = 'smartpark_v2_jwt';
const USER_KEY = 'smartpark_v2_user';

export class ApiAdapter {
  constructor(baseUrl = import.meta.env?.VITE_API_URL || '') {
    this.baseUrl = String(baseUrl).replace(/\/$/, '');
  }

  getToken() {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(TOKEN_KEY) : null;
  }

  setSession(token, user) {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(TOKEN_KEY, token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    }
  }

  clearSession() {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    }
  }

  async request(path, options = {}) {
    const token = this.getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };
    const res = await fetch(`${this.baseUrl}${path}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || data.error || `HTTP ${res.status}`);
    return data;
  }

  async login({ username, password }) {
    const res = await this.request('/api/v2/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    this.setSession(res.token, res.user);
    return res;
  }

  async fetchKiosk() {
    return this.request('/api/v2/public/kiosko');
  }
}
