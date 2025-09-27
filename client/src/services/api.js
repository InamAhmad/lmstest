import axios from 'axios';
import toast from 'react-hot-toast';

// Create axios instance
const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
  timeout: 10000,
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
      toast.error('Session expired. Please login again.');
    } else if (error.response?.status === 403) {
      toast.error('Access denied. You do not have permission to perform this action.');
    } else if (error.response?.status >= 500) {
      toast.error('Server error. Please try again later.');
    } else if (error.code === 'ECONNABORTED') {
      toast.error('Request timeout. Please check your connection.');
    }
    
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  register: (userData) => api.post('/auth/register', userData),
  getCurrentUser: () => api.get('/auth/me'),
  updateProfile: (profileData) => api.put('/auth/profile', profileData),
  changePassword: (currentPassword, newPassword) => 
    api.put('/auth/change-password', { currentPassword, newPassword }),
};

// Users API
export const usersAPI = {
  getUsers: (params) => api.get('/users', { params }),
  getUser: (id) => api.get(`/users/${id}`),
  updateUser: (id, userData) => api.put(`/users/${id}`, userData),
  deleteUser: (id) => api.delete(`/users/${id}`),
  activateUser: (id) => api.put(`/users/${id}/activate`),
  getUserStats: () => api.get('/users/stats/overview'),
};

// Courses API
export const coursesAPI = {
  getCourses: (params) => api.get('/courses', { params }),
  getCourse: (id) => api.get(`/courses/${id}`),
  createCourse: (courseData) => api.post('/courses', courseData),
  updateCourse: (id, courseData) => api.put(`/courses/${id}`, courseData),
  deleteCourse: (id) => api.delete(`/courses/${id}`),
  enrollStudent: (id, studentId) => api.post(`/courses/${id}/enroll`, { studentId }),
  unenrollStudent: (id, studentId) => api.delete(`/courses/${id}/unenroll/${studentId}`),
  getCourseStats: () => api.get('/courses/stats/overview'),
};

// Students API
export const studentsAPI = {
  getStudents: (params) => api.get('/students', { params }),
  getStudent: (id) => api.get(`/students/${id}`),
  createStudent: (studentData) => api.post('/students', studentData),
  updateStudent: (id, studentData) => api.put(`/students/${id}`, studentData),
  assignBatch: (id, batchId) => api.put(`/students/${id}/assign-batch`, { batchId }),
  getStudentCourses: (id) => api.get(`/students/${id}/courses`),
  getStudentStats: () => api.get('/students/stats/overview'),
};

// Attendance API
export const attendanceAPI = {
  getAttendance: (params) => api.get('/attendance', { params }),
  markAttendance: (attendanceData) => api.post('/attendance', attendanceData),
  markBulkAttendance: (bulkData) => api.post('/attendance/bulk', bulkData),
  updateAttendance: (id, attendanceData) => api.put(`/attendance/${id}`, attendanceData),
  getAttendanceStats: (studentId) => api.get(`/attendance/stats/${studentId}`),
  getAttendanceSummary: (params) => api.get('/attendance/reports/summary', { params }),
};

// Fees API
export const feesAPI = {
  getFees: (params) => api.get('/fees', { params }),
  createFee: (feeData) => api.post('/fees', feeData),
  markFeePaid: (id, paymentData) => api.put(`/fees/${id}/pay`, paymentData),
  updateFee: (id, feeData) => api.put(`/fees/${id}`, feeData),
  getStudentFees: (studentId, params) => api.get(`/fees/student/${studentId}`, { params }),
  getFeeSummary: (params) => api.get('/fees/reports/summary', { params }),
  createBulkFees: (feesData) => api.post('/fees/bulk-create', feesData),
};

// Timetables API
export const timetablesAPI = {
  getTimetables: (params) => api.get('/timetables', { params }),
  createTimetable: (timetableData) => api.post('/timetables', timetableData),
  updateTimetable: (id, timetableData) => api.put(`/timetables/${id}`, timetableData),
  deleteTimetable: (id) => api.delete(`/timetables/${id}`),
  getCalendarTimetable: (batchId, params) => api.get(`/timetables/calendar/${batchId}`, { params }),
  checkConflicts: (params) => api.get('/timetables/conflicts', { params }),
  getTeacherTimetable: (teacherId) => api.get(`/timetables/teacher/${teacherId}`),
};

// Assignments API
export const assignmentsAPI = {
  getAssignments: (params) => api.get('/assignments', { params }),
  getAssignment: (id) => api.get(`/assignments/${id}`),
  createAssignment: (assignmentData) => api.post('/assignments', assignmentData),
  updateAssignment: (id, assignmentData) => api.put(`/assignments/${id}`, assignmentData),
  deleteAssignment: (id) => api.delete(`/assignments/${id}`),
  submitAssignment: (id, submissionData) => api.post(`/assignments/${id}/submit`, submissionData),
  gradeAssignment: (id, submissionId, gradeData) => api.put(`/assignments/${id}/grade/${submissionId}`, gradeData),
  getStudentAssignments: (studentId) => api.get(`/assignments/student/${studentId}`),
};

// Grades API
export const gradesAPI = {
  getGrades: (params) => api.get('/grades', { params }),
  createGrade: (gradeData) => api.post('/grades', gradeData),
  updateGrade: (id, gradeData) => api.put(`/grades/${id}`, gradeData),
  deleteGrade: (id) => api.delete(`/grades/${id}`),
  getStudentGrades: (studentId, params) => api.get(`/grades/student/${studentId}`, { params }),
  getCourseGrades: (courseId, params) => api.get(`/grades/course/${courseId}`, { params }),
  getPerformanceReports: (params) => api.get('/grades/reports/performance', { params }),
};

// Announcements API
export const announcementsAPI = {
  getAnnouncements: (params) => api.get('/announcements', { params }),
  getAnnouncement: (id) => api.get(`/announcements/${id}`),
  createAnnouncement: (announcementData) => api.post('/announcements', announcementData),
  updateAnnouncement: (id, announcementData) => api.put(`/announcements/${id}`, announcementData),
  deleteAnnouncement: (id) => api.delete(`/announcements/${id}`),
  pinAnnouncement: (id) => api.put(`/announcements/${id}/pin`),
  getAnnouncementStats: () => api.get('/announcements/stats/overview'),
};

// Resources API
export const resourcesAPI = {
  getResources: (params) => api.get('/resources', { params }),
  getResource: (id) => api.get(`/resources/${id}`),
  createResource: (resourceData) => api.post('/resources', resourceData),
  updateResource: (id, resourceData) => api.put(`/resources/${id}`, resourceData),
  deleteResource: (id) => api.delete(`/resources/${id}`),
  downloadResource: (id) => api.get(`/resources/download/${id}`),
  getResourceStats: () => api.get('/resources/stats/overview'),
  getCourseResources: (courseId) => api.get(`/resources/course/${courseId}`),
};

// Certificates API
export const certificatesAPI = {
  getCertificates: (params) => api.get('/certificates', { params }),
  getCertificate: (id) => api.get(`/certificates/${id}`),
  createCertificate: (certificateData) => api.post('/certificates', certificateData),
  updateCertificate: (id, certificateData) => api.put(`/certificates/${id}`, certificateData),
  deleteCertificate: (id) => api.delete(`/certificates/${id}`),
  approveCertificate: (id) => api.put(`/certificates/${id}/approve`),
  issueCertificate: (id) => api.put(`/certificates/${id}/issue`),
  verifyCertificate: (verificationCode) => api.get(`/certificates/verify/${verificationCode}`),
  getStudentCertificates: (studentId) => api.get(`/certificates/student/${studentId}`),
  getCertificateStats: () => api.get('/certificates/stats/overview'),
};

// Reports API
export const reportsAPI = {
  getDashboard: () => api.get('/reports/dashboard'),
  getAttendanceReports: (params) => api.get('/reports/attendance', { params }),
  getFinancialReports: (params) => api.get('/reports/financial', { params }),
  getAcademicReports: (params) => api.get('/reports/academic', { params }),
};

export default api;