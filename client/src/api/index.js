import { api } from './client.js';

export const authApi = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
};

export const dashboardApi = {
  summary: () => api.get('/dashboard/summary').then((r) => r.data.data),
};

export const studentsApi = {
  meta: () => api.get('/students/meta').then((r) => r.data.data),
  list: (params) => api.get('/students', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/students/${id}`).then((r) => r.data.data),
  overview: (id) => api.get(`/students/${id}/overview`).then((r) => r.data.data),
  create: (payload) => api.post('/students', payload).then((r) => r.data.data),
  update: (id, payload) => api.put(`/students/${id}`, payload).then((r) => r.data.data),
  setStatus: (id, isActive) => api.patch(`/students/${id}/status`, { isActive }).then((r) => r.data.data),
  remove: (id) => api.delete(`/students/${id}`).then((r) => r.data),
  uploadPhoto: (id, file) => {
    const fd = new FormData();
    fd.append('photo', file);
    return api
      .post(`/students/${id}/photo`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      .then((r) => r.data.data);
  },
  removePhoto: (id) => api.delete(`/students/${id}/photo`).then((r) => r.data.data),
};

export const attendanceApi = {
  sheet: (params) => api.get('/attendance/sheet', { params }).then((r) => r.data.data),
  saveBulk: (payload) => api.post('/attendance/bulk', payload).then((r) => r.data),
  edit: (id, payload) => api.patch(`/attendance/${id}`, payload).then((r) => r.data.data),
  monthly: (params) => api.get('/attendance/monthly', { params }).then((r) => r.data.data),
  absents: (params) => api.get('/attendance/absents', { params }).then((r) => r.data.data),
  history: (studentId, params) =>
    api.get(`/attendance/history/${studentId}`, { params }).then((r) => r.data.data),
};

export const testsApi = {
  dates: () => api.get('/tests/dates').then((r) => r.data.data),
  sheet: (params) => api.get('/tests/sheet', { params }).then((r) => r.data.data),
  saveStudentMark: (studentId, date, payload) =>
    api.put(`/tests/student/${studentId}/date/${date}`, payload).then((r) => r.data),
  deleteStudentRecord: (studentId, date) =>
    api.delete(`/tests/student/${studentId}/date/${date}`).then((r) => r.data),
  uploadStudentPapers: (studentId, date, files) => {
    const fd = new FormData();
    Array.from(files).forEach((file) => fd.append('papers', file));
    return api
      .post(`/tests/student/${studentId}/date/${date}/papers`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
  replaceStudentPaper: (studentId, date, photoId, file) => {
    const fd = new FormData();
    fd.append('paper', file);
    return api
      .put(`/tests/student/${studentId}/date/${date}/papers/${photoId}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data);
  },
  deleteStudentPaper: (studentId, date, photoId) =>
    api.delete(`/tests/student/${studentId}/date/${date}/papers/${photoId}`).then((r) => r.data.data),
  monthlyReport: (params) => api.get('/tests/monthly-report', { params }).then((r) => r.data.data),
  studentTests: (studentId) => api.get(`/tests/student/${studentId}`).then((r) => r.data.data),
};

export const feesApi = {
  dashboard: (params) => api.get('/fees/dashboard', { params }).then((r) => r.data.data),
  studentLedger: (studentId) => api.get(`/fees/student/${studentId}`).then((r) => r.data.data),
  payments: (params) => api.get('/fees/payments', { params }).then((r) => r.data.data),
  recordPayment: (payload) => api.post('/fees/payments', payload).then((r) => r.data.data),
  receipt: (id) => api.get(`/fees/payments/${id}/receipt`).then((r) => r.data.data),
};
