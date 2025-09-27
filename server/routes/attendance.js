const express = require('express');
const { body, validationResult } = require('express-validator');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/attendance
// @desc    Get attendance records
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      student, 
      course, 
      batch, 
      date, 
      startDate, 
      endDate,
      status 
    } = req.query;

    const query = {};
    
    // Role-based filtering
    if (req.user.role === 'student') {
      query.student = req.user._id;
    } else if (req.user.role === 'teacher') {
      // Teachers can only see attendance for their courses
      const teacherCourses = await Course.find({ instructor: req.user._id }).select('_id');
      query.course = { $in: teacherCourses.map(c => c._id) };
    }

    if (student) query.student = student;
    if (course) query.course = course;
    if (batch) query.batch = batch;
    if (status) query.status = status;
    if (date) {
      const targetDate = new Date(date);
      const nextDay = new Date(targetDate);
      nextDay.setDate(nextDay.getDate() + 1);
      query.date = { $gte: targetDate, $lt: nextDay };
    }
    if (startDate && endDate) {
      query.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }

    const attendance = await Attendance.find(query)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('markedBy', 'firstName lastName')
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Attendance.countDocuments(query);

    res.json({
      attendance,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/attendance
// @desc    Mark attendance
// @access  Private (Teacher/Admin)
router.post('/', auth, authorize('teacher', 'admin'), [
  body('student').isMongoId().withMessage('Valid student ID is required'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status'),
  body('session').optional().isIn(['morning', 'afternoon', 'evening'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { student, course, batch, date, status, session = 'morning', remarks, lateMinutes = 0 } = req.body;

    // Check if teacher has access to this course
    if (req.user.role === 'teacher') {
      const courseExists = await Course.findOne({ 
        _id: course, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    // Check if attendance already exists for this date and session
    const existingAttendance = await Attendance.findOne({
      student,
      course,
      date: new Date(date),
      session
    });

    if (existingAttendance) {
      return res.status(400).json({ message: 'Attendance already marked for this date and session' });
    }

    const attendance = new Attendance({
      student,
      course,
      batch,
      date: new Date(date),
      status,
      session,
      markedBy: req.user._id,
      remarks,
      isLate: status === 'late',
      lateMinutes: status === 'late' ? lateMinutes : 0
    });

    await attendance.save();

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('markedBy', 'firstName lastName');

    res.status(201).json({
      message: 'Attendance marked successfully',
      attendance: populatedAttendance
    });
  } catch (error) {
    console.error('Mark attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/attendance/bulk
// @desc    Mark bulk attendance
// @access  Private (Teacher/Admin)
router.post('/bulk', auth, authorize('teacher', 'admin'), [
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('attendance').isArray().withMessage('Attendance array is required'),
  body('session').optional().isIn(['morning', 'afternoon', 'evening'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { course, batch, date, attendance: attendanceData, session = 'morning' } = req.body;

    // Check if teacher has access to this course
    if (req.user.role === 'teacher') {
      const courseExists = await Course.findOne({ 
        _id: course, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    const attendanceRecords = [];
    const errors = [];

    for (const record of attendanceData) {
      try {
        // Check if attendance already exists
        const existingAttendance = await Attendance.findOne({
          student: record.student,
          course,
          date: new Date(date),
          session
        });

        if (existingAttendance) {
          errors.push(`Attendance already marked for student ${record.student}`);
          continue;
        }

        const attendance = new Attendance({
          student: record.student,
          course,
          batch,
          date: new Date(date),
          status: record.status,
          session,
          markedBy: req.user._id,
          remarks: record.remarks,
          isLate: record.status === 'late',
          lateMinutes: record.status === 'late' ? (record.lateMinutes || 0) : 0
        });

        await attendance.save();
        attendanceRecords.push(attendance);
      } catch (error) {
        errors.push(`Error marking attendance for student ${record.student}: ${error.message}`);
      }
    }

    res.status(201).json({
      message: `Bulk attendance marked. ${attendanceRecords.length} records created.`,
      recordsCreated: attendanceRecords.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Bulk attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/attendance/:id
// @desc    Update attendance record
// @access  Private (Teacher/Admin)
router.put('/:id', auth, authorize('teacher', 'admin'), [
  body('status').isIn(['present', 'absent', 'late', 'excused']).withMessage('Invalid status')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const attendance = await Attendance.findById(req.params.id);
    if (!attendance) {
      return res.status(404).json({ message: 'Attendance record not found' });
    }

    // Check if teacher has access to this course
    if (req.user.role === 'teacher') {
      const courseExists = await Course.findOne({ 
        _id: attendance.course, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    const { status, remarks, lateMinutes } = req.body;
    
    attendance.status = status;
    if (remarks) attendance.remarks = remarks;
    attendance.isLate = status === 'late';
    attendance.lateMinutes = status === 'late' ? (lateMinutes || 0) : 0;

    await attendance.save();

    const populatedAttendance = await Attendance.findById(attendance._id)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('markedBy', 'firstName lastName');

    res.json({
      message: 'Attendance updated successfully',
      attendance: populatedAttendance
    });
  } catch (error) {
    console.error('Update attendance error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/stats/:studentId
// @desc    Get attendance statistics for a student
// @access  Private
router.get('/stats/:studentId', auth, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { course, startDate, endDate } = req.query;

    // Check permissions
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const query = { student: studentId };
    if (course) query.course = course;
    if (startDate && endDate) {
      query.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }

    const attendance = await Attendance.find(query)
      .populate('course', 'title code')
      .sort({ date: -1 });

    const totalClasses = attendance.length;
    const presentClasses = attendance.filter(a => a.status === 'present').length;
    const absentClasses = attendance.filter(a => a.status === 'absent').length;
    const lateClasses = attendance.filter(a => a.status === 'late').length;
    const excusedClasses = attendance.filter(a => a.status === 'excused').length;

    const attendancePercentage = totalClasses > 0 ? 
      Math.round(((presentClasses + lateClasses) / totalClasses) * 100) : 0;

    // Group by course
    const courseStats = {};
    attendance.forEach(record => {
      const courseId = record.course._id.toString();
      if (!courseStats[courseId]) {
        courseStats[courseId] = {
          course: record.course,
          total: 0,
          present: 0,
          absent: 0,
          late: 0,
          excused: 0,
          percentage: 0
        };
      }
      
      courseStats[courseId].total++;
      courseStats[courseId][record.status]++;
    });

    // Calculate percentages for each course
    Object.values(courseStats).forEach(stat => {
      stat.percentage = stat.total > 0 ? 
        Math.round(((stat.present + stat.late) / stat.total) * 100) : 0;
    });

    res.json({
      totalClasses,
      presentClasses,
      absentClasses,
      lateClasses,
      excusedClasses,
      attendancePercentage,
      courseStats: Object.values(courseStats)
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/attendance/reports/summary
// @desc    Get attendance summary report
// @access  Private (Admin/Teacher)
router.get('/reports/summary', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const { course, batch, startDate, endDate } = req.query;

    const matchQuery = {};
    if (course) matchQuery.course = course;
    if (batch) matchQuery.batch = batch;
    if (startDate && endDate) {
      matchQuery.date = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }

    // Teacher can only see their courses
    if (req.user.role === 'teacher') {
      const teacherCourses = await Course.find({ instructor: req.user._id }).select('_id');
      matchQuery.course = { $in: teacherCourses.map(c => c._id) };
    }

    const summary = await Attendance.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const totalRecords = await Attendance.countDocuments(matchQuery);
    const presentCount = summary.find(s => s._id === 'present')?.count || 0;
    const absentCount = summary.find(s => s._id === 'absent')?.count || 0;
    const lateCount = summary.find(s => s._id === 'late')?.count || 0;
    const excusedCount = summary.find(s => s._id === 'excused')?.count || 0;

    const overallPercentage = totalRecords > 0 ? 
      Math.round(((presentCount + lateCount) / totalRecords) * 100) : 0;

    res.json({
      totalRecords,
      presentCount,
      absentCount,
      lateCount,
      excusedCount,
      overallPercentage,
      summary
    });
  } catch (error) {
    console.error('Get attendance summary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;