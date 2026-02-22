const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

class ApiService {
  constructor() {
    this.baseUrl = API_BASE_URL;
  }

  getHeaders() {
    const headers = {
      'Content-Type': 'application/json'
    };

    const token = localStorage.getItem('token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  async request(method, endpoint, data = null, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const config = {
      method,
      headers: this.getHeaders(),
      ...options
    };

    if (data && method !== 'GET') {
      config.body = JSON.stringify(data);
    }

    const response = await fetch(url, config);
    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(responseData.error || 'Request failed');
      error.status = response.status;
      error.data = responseData;
      throw error;
    }

    return { data: responseData, status: response.status };
  }

  get(endpoint) {
    return this.request('GET', endpoint);
  }

  post(endpoint, data) {
    return this.request('POST', endpoint, data);
  }

  put(endpoint, data) {
    return this.request('PUT', endpoint, data);
  }

  delete(endpoint) {
    return this.request('DELETE', endpoint);
  }

  async uploadFile(endpoint, formData) {
    const url = `${this.baseUrl}${endpoint}`;
    const token = localStorage.getItem('token');

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      },
      body: formData
    });

    const responseData = await response.json().catch(() => ({}));

    if (!response.ok) {
      const error = new Error(responseData.error || 'Upload failed');
      error.status = response.status;
      error.data = responseData;
      throw error;
    }

    return { data: responseData, status: response.status };
  }

  getDownloadUrl(endpoint) {
    const token = localStorage.getItem('token');
    return `${this.baseUrl}${endpoint}?token=${token}`;
  }
}

const api = new ApiService();
export default api;
