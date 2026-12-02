/**
 * JOBJOB REST API Client (Session Cookie + Auth Endpoints)
 */

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

async function request(url, options = {}) {
  const isFormData = options.body instanceof FormData;
  const headers = isFormData
    ? { ...(options.headers || {}) }
    : { 'Content-Type': 'application/json', ...(options.headers || {}) };

  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.status === 401 && !url.startsWith('/api/auth/')) {
    if (typeof unauthorizedHandler === 'function') {
      unauthorizedHandler(payload?.error || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
    }
    throw new Error(payload?.error || 'กรุณาเข้าสู่ระบบด้วยบัญชี Google ก่อนใช้งาน');
  }

  if (!response.ok) {
    const message = payload?.error || `คำขอล้มเหลว (${response.status})`;
    throw new Error(message);
  }

  return payload;
}

export const api = {
  // Authentication
  getAuthMe() {
    return request('/api/auth/me');
  },

  getAuthBootstrap() {
    return request('/api/auth/bootstrap');
  },

  loginWithGoogleToken(credential) {
    return request('/api/auth/google-token', {
      method: 'POST',
      body: JSON.stringify({ credential })
    });
  },

  logout() {
    return request('/api/auth/logout', { method: 'POST' });
  },

  // Dashboard
  getDashboardSummary() {
    return request('/api/dashboard/summary');
  },

  // Companies
  listCompanies() {
    return request('/api/companies');
  },

  createCompany(data) {
    return request('/api/companies', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  updateCompany(companyId, data) {
    return request(`/api/companies/${encodeURIComponent(companyId)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  deleteCompany(companyId) {
    return request(`/api/companies/${encodeURIComponent(companyId)}`, {
      method: 'DELETE'
    });
  },

  // Projects
  getProjectDetail(projectId) {
    return request(`/api/projects/${encodeURIComponent(projectId)}`);
  },

  createProject(data) {
    return request('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  updateProject(projectId, data) {
    return request(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  deleteProject(projectId) {
    return request(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE'
    });
  },

  // Tasks
  createTask(data) {
    return request('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  updateTask(taskId, data) {
    return request(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    });
  },

  deleteTask(taskId) {
    return request(`/api/tasks/${encodeURIComponent(taskId)}`, {
      method: 'DELETE'
    });
  },

  // Expenses (supports JSON or FormData for receipt uploads)
  createExpense(dataOrFormData) {
    const body =
      dataOrFormData instanceof FormData ? dataOrFormData : JSON.stringify(dataOrFormData);
    return request('/api/expenses', {
      method: 'POST',
      body
    });
  },

  updateExpense(expenseId, dataOrFormData) {
    const body =
      dataOrFormData instanceof FormData ? dataOrFormData : JSON.stringify(dataOrFormData);
    return request(`/api/expenses/${encodeURIComponent(expenseId)}`, {
      method: 'PATCH',
      body
    });
  },

  deleteExpense(expenseId) {
    return request(`/api/expenses/${encodeURIComponent(expenseId)}`, {
      method: 'DELETE'
    });
  }
};
