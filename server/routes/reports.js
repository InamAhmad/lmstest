const express = require('express');
const User = require('../models/User');
const Course = require('../models/Course');
const Attendance = require('../models/Attendance');
const Fee = require('../models/Fee');
const Grade = require('../models/Grade');
const Certificate = require('../models/Certificate');
const Announcement = require('../models/Announcement');
const Resource = require('../models/Resource');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/reports/dashboard
// @desc    Get dashboard statistics
// @access  Private
router.get('/dashboard', auth, async (req, res) => {
  try {
    let dashboardData = {};

    if (req.user.role === 'admin') {
      // Admin dashboard
      dashboardData = await getAdminDashboard();
    } else if (req.user.role === 'teacher') {
      // Teacher dashboard
      dashboardData = await getTeacherDashboard(req.user._id);
    } else if (req.user.role === 'student') {
      // Student dashboard
      dashboardData = await getStudentDashboard(req.user._id);
    }

    res.json(dashboardData);
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Admin dashboard data
async function getAdminDashboard() {
  const [
    totalStudents,
    totalTeachers,
    totalCourses,
    totalBatches,
    recentStudents,
    recentTeachers,
    activeCourses,
    totalRevenue,
    pendingFees,
    attendanceStats,
    gradeStats,
    recentAnnouncements
  ] = await Promise.all([
    User.countDocuments({ role: 'student', isActive: true }),
    User.countDocuments({ role: 'teacher', isActive: true }),
    Course.countDocuments({ isActive: true }),
    require('../models/Batch').countDocuments({ isActive: true }),
    User.find({ role: 'student', isActive: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('firstName lastName studentId enrollmentDate'),
    User.find({ role: 'teacher', isActive: true })
      .sort({ createdAt: -1 })
      .limit(5)
      .select('firstName lastName employeeId hireDate'),
    Course.find({ isActive: true })
      .populate('instructor', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5)
      .select('title code instructor enrollmentCount'),
    Fee.aggregate([
      { $match: { status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),
    Fee.aggregate([
      { $match: { status: 'pending' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),
    getAttendanceStats(),
    getGradeStats(),
    Announcement.find({ isActive: true })
      .sort({ publishDate: -1 })
      .limit(5)
      .populate('createdBy', 'firstName lastName')
      .select('title type priority publishDate createdBy')
  ]);

  return {
    overview: {
      totalStudents,
      totalTeachers,
      totalCourses,
      totalBatches,
      totalRevenue: totalRevenue[0]?.total || 0,
      pendingFees: pendingFees[0]?.total || 0
    },
    recentStudents,
    recentTeachers,
    activeCourses,
    attendanceStats,
    gradeStats,
    recentAnnouncements
  };
}

// Teacher dashboard data
async function getTeacherDashboard(teacherId) {
  const [
    assignedCourses,
    totalStudents,
    recentAssignments,
    attendanceStats,
    gradeStats,
    recentAnnouncements
  ] = await Promise.all([
    Course.find({ instructor: teacherId, isActive: true })
      .select('title code enrollmentCount startDate endDate'),
    Course.aggregate([
      { $match: { instructor: teacherId, isActive: true } },
      { $group: { _id: null, total: { $sum: { $size: '$enrolledStudents' } } } }
    ]),
    require('../models/Assignment').find({ instructor: teacherId, isActive: true })
      .populate('course', 'title code')
      .sort({ dueDate: 1 })
      .limit(5)
      .select('title course dueDate submissionCount'),
    getTeacherAttendanceStats(teacherId),
    getTeacherGradeStats(teacherId),
    Announcement.find({ 
      createdBy: teacherId, 
      isActive: true 
    })
      .sort({ publishDate: -1 })
      .limit(5)
      .select('title type priority publishDate')
  ]);

  return {
    overview: {
      assignedCourses: assignedCourses.length,
      totalStudents: totalStudents[0]?.total || 0
    },
    assignedCourses,
    recentAssignments,
    attendanceStats,
    gradeStats,
    recentAnnouncements
  };
}

// Student dashboard data
async function getStudentDashboard(studentId) {
  const [
    enrolledCourses,
    recentAssignments,
    attendanceStats,
    gradeStats,
    feeStatus,
    recentAnnouncements,
    upcomingClasses
  ] = await Promise.all([
    Course.find({
      'enrolledStudents.student': studentId,
      isActive: true
    })
    .populate('instructor', 'firstName lastName')
    .select('title code instructor startDate endDate'),
    require('../models/Assignment').find({
      course: { $in: await getStudentCourseIds(studentId) },
      isActive: true
    })
    .populate('course', 'title code')
    .sort({ dueDate: 1 })
    .limit(5)
    .select('title course dueDate'),
    getStudentAttendanceStats(studentId),
    getStudentGradeStats(studentId),
    getStudentFeeStatus(studentId),
    getStudentAnnouncements(studentId),
    getUpcomingClasses(studentId)
  ]);

  return {
    overview: {
      enrolledCourses: enrolledCourses.length,
      pendingAssignments: recentAssignments.filter(a => new Date(a.dueDate) > new Date()).length
    },
    enrolledCourses,
    recentAssignments,
    attendanceStats,
    gradeStats,
    feeStatus,
    recentAnnouncements,
    upcomingClasses
  };
}

// Helper functions
async function getAttendanceStats() {
  const [totalRecords, presentCount, absentCount] = await Promise.all([
    Attendance.countDocuments(),
    Attendance.countDocuments({ status: 'present' }),
    Attendance.countDocuments({ status: 'absent' })
  ]);

  return {
    totalRecords,
    presentCount,
    absentCount,
    attendancePercentage: totalRecords > 0 ? 
      Math.round((presentCount / totalRecords) * 100) : 0
  };
}

async function getGradeStats() {
  const [totalGrades, averageGPA, passedCount] = await Promise.all([
    Grade.countDocuments(),
    Grade.aggregate([
      { $group: { _id: null, average: { $avg: '$gpa' } } }
    ]),
    Grade.countDocuments({ isPassed: true })
  ]);

  return {
    totalGrades,
    averageGPA: averageGPA[0]?.average || 0,
    passedCount,
    passRate: totalGrades > 0 ? Math.round((passedCount / totalGrades) * 100) : 0
  };
}

async function getTeacherAttendanceStats(teacherId) {
  const teacherCourses = await Course.find({ instructor: teacherId }).select('_id');
  const courseIds = teacherCourses.map(c => c._id);

  const [totalRecords, presentCount] = await Promise.all([
    Attendance.countDocuments({ course: { $in: courseIds } }),
    Attendance.countDocuments({ course: { $in: courseIds }, status: 'present' })
  ]);

  return {
    totalRecords,
    presentCount,
    attendancePercentage: totalRecords > 0 ? 
      Math.round((presentCount / totalRecords) * 100) : 0
  };
}

async function getTeacherGradeStats(teacherId) {
  const teacherCourses = await Course.find({ instructor: teacherId }).select('_id');
  const courseIds = teacherCourses.map(c => c._id);

  const [totalGrades, averageGPA] = await Promise.all([
    Grade.countDocuments({ course: { $in: courseIds } }),
    Grade.aggregate([
      { $match: { course: { $in: courseIds } } },
      { $group: { _id: null, average: { $avg: '$gpa' } } }
    ])
  ]);

  return {
    totalGrades,
    averageGPA: averageGPA[0]?.average || 0
  };
}

async function getStudentAttendanceStats(studentId) {
  const [totalClasses, presentClasses] = await Promise.all([
    Attendance.countDocuments({ student: studentId }),
    Attendance.countDocuments({ student: studentId, status: 'present' })
  ]);

  return {
    totalClasses,
    presentClasses,
    attendancePercentage: totalClasses > 0 ? 
      Math.round((presentClasses / totalClasses) * 100) : 0
  };
}

async function getStudentGradeStats(studentId) {
  const [totalGrades, averageGPA, passedCount] = await Promise.all([
    Grade.countDocuments({ student: studentId }),
    Grade.aggregate([
      { $match: { student: studentId } },
      { $group: { _id: null, average: { $avg: '$gpa' } } }
    ]),
    Grade.countDocuments({ student: studentId, isPassed: true })
  ]);

  return {
    totalGrades,
    averageGPA: averageGPA[0]?.average || 0,
    passedCount,
    passRate: totalGrades > 0 ? Math.round((passedCount / totalGrades) * 100) : 0
  };
}

async function getStudentFeeStatus(studentId) {
  const [totalFees, paidFees, pendingFees] = await Promise.all([
    Fee.countDocuments({ student: studentId }),
    Fee.countDocuments({ student: studentId, status: 'paid' }),
    Fee.countDocuments({ student: studentId, status: 'pending' })
  ]);

  const [totalAmount, paidAmount] = await Promise.all([
    Fee.aggregate([
      { $match: { student: studentId } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]),
    Fee.aggregate([
      { $match: { student: studentId, status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ])
  ]);

  return {
    totalFees,
    paidFees,
    pendingFees,
    totalAmount: totalAmount[0]?.total || 0,
    paidAmount: paidAmount[0]?.total || 0,
    pendingAmount: (totalAmount[0]?.total || 0) - (paidAmount[0]?.total || 0)
  };
}

async function getStudentAnnouncements(studentId) {
  const student = await User.findById(studentId).populate('batch');
  const studentCourses = await getStudentCourseIds(studentId);

  return Announcement.find({
    isActive: true,
    $or: [
      { targetAudience: 'all' },
      { targetAudience: 'students' },
      { targetUsers: studentId },
      { targetBatch: student.batch },
      { targetCourse: { $in: studentCourses } }
    ]
  })
  .populate('createdBy', 'firstName lastName')
  .sort({ publishDate: -1 })
  .limit(5)
  .select('title type priority publishDate createdBy');
}

async function getUpcomingClasses(studentId) {
  const student = await User.findById(studentId);
  if (!student.batch) return [];

  const today = new Date();
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  return require('../models/Timetable').find({
    batch: student.batch,
    isActive: true,
    startDate: { $lte: nextWeek },
    endDate: { $gte: today }
  })
  .populate('course', 'title code')
  .populate('instructor', 'firstName lastName')
  .sort({ dayOfWeek: 1, startTime: 1 })
  .limit(10)
  .select('course instructor dayOfWeek startTime endTime room');
}

async function getStudentCourseIds(studentId) {
  const courses = await Course.find({
    'enrolledStudents.student': studentId,
    isActive: true
  }).select('_id');
  return courses.map(c => c._id);
}

// @route   GET /api/reports/attendance
// @desc    Get attendance reports
// @access  Private (Admin/Teacher)
router.get('/attendance', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const { startDate, endDate, batch, course } = req.query;

    const matchQuery = {};
    if (startDate && endDate) {
      matchQuery.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    if (batch) matchQuery.batch = batch;
    if (course) matchQuery.course = course;

    // Teacher can only see their courses
    if (req.user.role === 'teacher') {
      const teacherCourses = await Course.find({ instructor: req.user._id }).select('_id');
      matchQuery.course = { $in: teacherCourses.map(c => c._id) };
    }

    const attendanceStats = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const dailyAttendance = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$date' } },
            status: '$status'
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.date': 1 } }
    ]);

    res.json({
      attendanceStats,
      dailyAttendance
    });
  } catch (error) {
    console.error('Get attendance reports error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/reports/financial
// @desc    Get financial reports
// @access  Private (Admin only)
router.get('/financial', auth, authorize('admin'), async (req, res) => {
  try {
    const { startDate, endDate, batch, course } = req.query;

    const matchQuery = {};
    if (startDate && endDate) {
      matchQuery.dueDate = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    if (batch) matchQuery.batch = batch;
    if (course) matchQuery.course = course;

    const [totalRevenue, paidFees, pendingFees, overdueFees] = await Promise.all([
      Fee.aggregate([
        { $match: { ...matchQuery, status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]),
      Fee.aggregate([
        { $match: { ...matchQuery, status: 'paid' } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } }
      ]),
      Fee.aggregate([
        { $match: { ...matchQuery, status: 'pending' } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } }
      ]),
      Fee.aggregate([
        { $match: { ...matchQuery, status: 'overdue' } },
        { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$amount' } } }
      ])
    ]);

    const monthlyRevenue = await Fee.aggregate([
      { $match: { status: 'paid' } },
      {
        $group: {
          _id: {
            year: { $year: '$paidDate' },
            month: { $month: '$paidDate' }
          },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    res.json({
      totalRevenue: totalRevenue[0]?.total || 0,
      paidFees: paidFees[0] || { count: 0, total: 0 },
      pendingFees: pendingFees[0] || { count: 0, total: 0 },
      overdueFees: overdueFees[0] || { count: 0, total: 0 },
      monthlyRevenue
    });
  } catch (error) {
    console.error('Get financial reports error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/reports/academic
// @desc    Get academic reports
// @access  Private (Admin/Teacher)
router.get('/academic', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const { startDate, endDate, batch, course } = req.query;

    const matchQuery = {};
    if (startDate && endDate) {
      matchQuery.gradedAt = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }
    if (batch) matchQuery.batch = batch;
    if (course) matchQuery.course = course;

    // Teacher can only see their courses
    if (req.user.role === 'teacher') {
      const teacherCourses = await Course.find({ instructor: req.user._id }).select('_id');
      matchQuery.course = { $in: teacherCourses.map(c => c._id) };
    }

    const [gradeStats, gradeDistribution, topPerformers] = await Promise.all([
      Grade.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: null,
            totalGrades: { $sum: 1 },
            averageGPA: { $avg: '$gpa' },
            averagePercentage: { $avg: '$percentage' },
            passedCount: { $sum: { $cond: [{ $gte: ['$percentage', 50] }, 1, 0] } }
          }
        }
      ]),
      Grade.aggregate([
        { $match: matchQuery },
        { $group: { _id: '$grade', count: { $sum: 1 } } },
        { $sort: { count: -1 } }
      ]),
      Grade.aggregate([
        { $match: matchQuery },
        {
          $group: {
            _id: '$student',
            averageGPA: { $avg: '$gpa' },
            totalGrades: { $sum: 1 }
          }
        },
        { $sort: { averageGPA: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'student'
          }
        },
        { $unwind: '$student' },
        {
          $project: {
            student: { firstName: 1, lastName: 1, studentId: 1 },
            averageGPA: { $round: ['$averageGPA', 2] },
            totalGrades: 1
          }
        }
      ])
    ]);

    res.json({
      gradeStats: gradeStats[0] || {
        totalGrades: 0,
        averageGPA: 0,
        averagePercentage: 0,
        passedCount: 0
      },
      gradeDistribution,
      topPerformers
    });
  } catch (error) {
    console.error('Get academic reports error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;