// REST API service layer aligned with the relational SQL schema.
// JWT tokens are persisted in sessionStorage so page reloads stay authenticated.

const TOKEN_KEY = 'sms_auth_token';

let inMemoryToken = (() => {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
})();
let unauthorizedHandler = null;

export function setAuthToken(token) {
  inMemoryToken = token || null;
  try {
    if (inMemoryToken) {
      window.sessionStorage.setItem(TOKEN_KEY, inMemoryToken);
    } else {
      window.sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getAuthToken() {
  return inMemoryToken;
}

export function onUnauthorized(handler) {
  unauthorizedHandler = handler;
}

async function request(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: 'Unexpected server response' };
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code || null;
    if (res.status === 401 && unauthorizedHandler && !path.includes('/api/auth/login')) {
      unauthorizedHandler(err);
    }
    throw err;
  }

  return data;
}

export const api = {
  // Auth & Public System Status
  getSystemStatus: () => request('/api/auth/status'),
  login: (email, password) =>
    request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request('/api/auth/me'),
  changePassword: (current_password, new_password) =>
    request('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ current_password, new_password }),
    }),

  // Settings (School Logo & Exam Header)
  getSettings: () => request('/api/settings'),
  updateSettings: (payload) =>
    request('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Teachers & Students
  getTeachers: () => request('/api/teachers'),
  getStudents: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const q = qs.toString();
    return request(`/api/students${q ? `?${q}` : ''}`);
  },
  createStudent: (payload) =>
    request('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Courses & Enrollments
  getCourses: (mine = false) => request(`/api/courses${mine ? '?mine=true' : ''}`),
  createCourse: (payload) =>
    request('/api/courses', { method: 'POST', body: JSON.stringify(payload) }),
  updateCourse: (id, payload) =>
    request(`/api/courses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCourse: (id) =>
    request(`/api/courses/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getEnrollments: (courseId = '') =>
    request(`/api/enrollments${courseId ? `?course_id=${encodeURIComponent(courseId)}` : ''}`),
  enrollStudent: (student_id, course_id) =>
    request('/api/enrollments', {
      method: 'POST',
      body: JSON.stringify({ student_id, course_id }),
    }),
  updateMarks: (enrollmentId, marks_obtained, total_marks = 100) =>
    request(`/api/enrollments/${encodeURIComponent(enrollmentId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ marks_obtained, total_marks }),
    }),
  removeEnrollment: (enrollmentId) =>
    request(`/api/enrollments/${encodeURIComponent(enrollmentId)}`, { method: 'DELETE' }),

  // Attendance
  getAttendanceSheet: (courseId, date) =>
    request(`/api/attendance/sheet?course_id=${encodeURIComponent(courseId)}&date=${encodeURIComponent(date)}`),
  saveAttendanceBulk: (course_id, date, records) =>
    request('/api/attendance/bulk', {
      method: 'POST',
      body: JSON.stringify({ course_id, date, records }),
    }),
  getAttendanceSummary: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, String(v));
    });
    const q = qs.toString();
    return request(`/api/attendance/summary${q ? `?${q}` : ''}`);
  },

  // Dues
  getDuesTree: () => request('/api/dues'),
  getDuesAlerts: () => request('/api/dues/alerts'),
  createDue: (payload) =>
    request('/api/dues', { method: 'POST', body: JSON.stringify(payload) }),
  payDue: (id, amount) =>
    request(`/api/dues/${encodeURIComponent(id)}/pay`, {
      method: 'PATCH',
      body: JSON.stringify({ amount }),
    }),

  // Paper Bank & Exams
  getPaperBank: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, String(v));
    });
    const q = qs.toString();
    return request(`/api/paper-bank${q ? `?${q}` : ''}`);
  },
  addQuestion: (payload) =>
    request('/api/paper-bank', { method: 'POST', body: JSON.stringify(payload) }),
  deleteQuestion: (id) =>
    request(`/api/paper-bank/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getExams: () => request('/api/exams'),
  createExam: (payload) =>
    request('/api/exams', { method: 'POST', body: JSON.stringify(payload) }),
  deleteExam: (id) =>
    request(`/api/exams/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Admin
  getAdminUsers: () => request('/api/admin/users'),
  approveUser: (id, role) =>
    request(`/api/admin/users/${encodeURIComponent(id)}/approve`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  rejectUser: (id) =>
    request(`/api/admin/users/${encodeURIComponent(id)}/reject`, { method: 'PATCH' }),
  changeUserRole: (id, role) =>
    request(`/api/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  changeUserStatus: (id, status) =>
    request(`/api/admin/users/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getAdminAnalytics: () => request('/api/admin/analytics'),
  getSchemaSql: () => request('/api/admin/schema'),

  // Super Admin
  getSuperOverview: () => request('/api/super/overview'),
  setLockdown: (blocked, reason_en, reason_ur) =>
    request('/api/super/lockdown', {
      method: 'POST',
      body: JSON.stringify({ blocked, reason_en, reason_ur }),
    }),
  dropDatabase: (confirm_phrase) =>
    request('/api/super/drop-database', {
      method: 'POST',
      body: JSON.stringify({ confirm_phrase }),
    }),
  destroySystem: (confirm_phrase) =>
    request('/api/super/destroy-system', {
      method: 'POST',
      body: JSON.stringify({ confirm_phrase }),
    }),
  forgotPassword: (email) =>
  request('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }),

  restoreDatabase: () =>
    request('/api/super/restore-database', { method: 'POST' }),
};
