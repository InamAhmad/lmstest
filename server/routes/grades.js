const express = require('express');
const { body, validationResult } = require('express-validator');
const Grade = require('../models/Grade');
const User = require('../models/User');
const Course = require('../models/Course');
const Assignment = require('../models/Assignment');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/grades
// @desc    Get grades
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      student, 
      course, 
      batch, 
      semester,
      academicYear 
    } = req.query;

    const query = {};
    
    // Role-based filtering
    if (req.user.role === 'student') {
      query.student = req.user._id;
    } else if (req.user.role === 'teacher') {
      // Teachers can only see grades for their courses
      const teacherCourses = await Course.find({ instructor: req.user._id }).select('_id');
      query.course = { $in: teacherCourses.map(c => c._id) };
    }

    if (student) query.student = student;
    if (course) query.course = course;
    if (batch) query.batch = batch;
    if (semester) query.semester = semester;
    if (academicYear) query.academicYear = academicYear;

    const grades = await Grade.find(query)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('assignment', 'title type')
      .populate('gradedBy', 'firstName lastName')
      .sort({ gradedAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Grade.countDocuments(query);

    res.json({
      grades,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get grades error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/grades
// @desc    Create grade record
// @access  Private (Teacher/Admin)
router.post('/', auth, authorize('teacher', 'admin'), [
  body('student').isMongoId().withMessage('Valid student ID is required'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('marksObtained').isInt({ min: 0 }).withMessage('Marks obtained must be non-negative'),
  body('maxMarks').isInt({ min: 1 }).withMessage('Max marks must be at least 1'),
  body('semester').trim().isLength({ min: 1 }).withMessage('Semester is required'),
  body('academicYear').trim().isLength({ min: 1 }).withMessage('Academic year is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      student,
      course,
      batch,
      assignment,
      exam,
      marksObtained,
      maxMarks,
      semester,
      academicYear,
      feedback,
      remarks
    } = req.body;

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

    // Check if marks exceed maximum
    if (marksObtained > maxMarks) {
      return res.status(400).json({ message: 'Marks obtained cannot exceed maximum marks' });
    }

    const grade = new Grade({
      student,
      course,
      batch,
      assignment,
      exam,
      marksObtained,
      maxMarks,
      semester,
      academicYear,
      feedback,
      remarks,
      gradedBy: req.user._id
    });

    await grade.save();

    const populatedGrade = await Grade.findById(grade._id)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('assignment', 'title type')
      .populate('gradedBy', 'firstName lastName');

    res.status(201).json({
      message: 'Grade recorded successfully',
      grade: populatedGrade
    });
  } catch (error) {
    console.error('Create grade error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/grades/:id
// @desc    Update grade record
// @access  Private (Teacher/Admin)
router.put('/:id', auth, authorize('teacher', 'admin'), [
  body('marksObtained').optional().isInt({ min: 0 }),
  body('maxMarks').optional().isInt({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const grade = await Grade.findById(req.params.id);
    if (!grade) {
      return res.status(404).json({ message: 'Grade record not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && grade.gradedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { marksObtained, maxMarks, feedback, remarks } = req.body;

    if (marksObtained !== undefined) grade.marksObtained = marksObtained;
    if (maxMarks !== undefined) grade.maxMarks = maxMarks;
    if (feedback !== undefined) grade.feedback = feedback;
    if (remarks !== undefined) grade.remarks = remarks;

    // Re-save to trigger pre-save middleware for recalculation
    await grade.save();

    const populatedGrade = await Grade.findById(grade._id)
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('assignment', 'title type')
      .populate('gradedBy', 'firstName lastName');

    res.json({
      message: 'Grade updated successfully',
      grade: populatedGrade
    });
  } catch (error) {
    console.error('Update grade error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/grades/student/:studentId
// @desc    Get grades for a specific student
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { course, semester, academicYear } = req.query;

    // Check permissions
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const query = { student: studentId };
    if (course) query.course = course;
    if (semester) query.semester = semester;
    if (academicYear) query.academicYear = academicYear;

    const grades = await Grade.find(query)
      .populate('course', 'title code credits')
      .populate('assignment', 'title type weightage')
      .populate('gradedBy', 'firstName lastName')
      .sort({ gradedAt: -1 });

    // Calculate GPA and statistics
    const totalCredits = grades.reduce((sum, grade) => sum + (grade.course.credits || 1), 0);
    const weightedGPA = grades.reduce((sum, grade) => {
      const credits = grade.course.credits || 1;
      return sum + (grade.gpa * credits);
    }, 0);
    const overallGPA = totalCredits > 0 ? weightedGPA / totalCredits : 0;

    const passedCourses = grades.filter(grade => grade.isPassed).length;
    const totalCourses = grades.length;
    const passRate = totalCourses > 0 ? Math.round((passedCourses / totalCourses) * 100) : 0;

    // Group by course
    const courseGrades = {};
    grades.forEach(grade => {
      const courseId = grade.course._id.toString();
      if (!courseGrades[courseId]) {
        courseGrades[courseId] = {
          course: grade.course,
          grades: [],
          averageGPA: 0,
          totalMarks: 0,
          obtainedMarks: 0
        };
      }
      courseGrades[courseId].grades.push(grade);
    });

    // Calculate course averages
    Object.values(courseGrades).forEach(courseGrade => {
      const totalMarks = courseGrade.grades.reduce((sum, g) => sum + g.maxMarks, 0);
      const obtainedMarks = courseGrade.grades.reduce((sum, g) => sum + g.marksObtained, 0);
      const averageGPA = courseGrade.grades.reduce((sum, g) => sum + g.gpa, 0) / courseGrade.grades.length;
      
      courseGrade.totalMarks = totalMarks;
      courseGrade.obtainedMarks = obtainedMarks;
      courseGrade.averageGPA = Math.round(averageGPA * 100) / 100;
    });

    res.json({
      grades,
      statistics: {
        overallGPA: Math.round(overallGPA * 100) / 100,
        totalCredits,
        passedCourses,
        totalCourses,
        passRate
      },
      courseGrades: Object.values(courseGrades)
    });
  } catch (error) {
    console.error('Get student grades error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/grades/course/:courseId
// @desc    Get grades for a specific course
// @access  Private (Teacher/Admin)
router.get('/course/:courseId', auth, authorize('teacher', 'admin'), async (req, res) => {
  try {
    const { courseId } = req.params;
    const { batch, semester, academicYear } = req.query;

    // Check if teacher has access to this course
    if (req.user.role === 'teacher') {
      const courseExists = await Course.findOne({ 
        _id: courseId, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    const query = { course: courseId };
    if (batch) query.batch = batch;
    if (semester) query.semester = semester;
    if (academicYear) query.academicYear = academicYear;

    const grades = await Grade.find(query)
      .populate('student', 'firstName lastName studentId')
      .populate('assignment', 'title type weightage')
      .populate('gradedBy', 'firstName lastName')
      .sort({ student: 1, gradedAt: -1 });

    // Calculate course statistics
    const totalStudents = [...new Set(grades.map(g => g.student._id.toString()))].length;
    const averageMarks = grades.length > 0 ? 
      grades.reduce((sum, g) => sum + g.marksObtained, 0) / grades.length : 0;
    const averagePercentage = grades.length > 0 ? 
      grades.reduce((sum, g) => sum + g.percentage, 0) / grades.length : 0;
    const averageGPA = grades.length > 0 ? 
      grades.reduce((sum, g) => sum + g.gpa, 0) / grades.length : 0;

    const gradeDistribution = {
      'A+': grades.filter(g => g.grade === 'A+').length,
      'A': grades.filter(g => g.grade === 'A').length,
      'A-': grades.filter(g => g.grade === 'A-').length,
      'B+': grades.filter(g => g.grade === 'B+').length,
      'B': grades.filter(g => g.grade === 'B').length,
      'B-': grades.filter(g => g.grade === 'B-').length,
      'C+': grades.filter(g => g.grade === 'C+').length,
      'C': grades.filter(g => g.grade === 'C').length,
      'C-': grades.filter(g => g.grade === 'C-').length,
      'D+': grades.filter(g => g.grade === 'D+').length,
      'D': grades.filter(g => g.grade === 'D').length,
      'F': grades.filter(g => g.grade === 'F').length
    };

    res.json({
      grades,
      statistics: {
        totalStudents,
        totalGrades: grades.length,
        averageMarks: Math.round(averageMarks * 100) / 100,
        averagePercentage: Math.round(averagePercentage * 100) / 100,
        averageGPA: Math.round(averageGPA * 100) / 100,
        gradeDistribution
      }
    });
  } catch (error) {
    console.error('Get course grades error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/grades/reports/performance
// @desc    Get performance reports
// @access  Private (Admin)
router.get('/reports/performance', auth, authorize('admin'), async (req, res) => {
  try {
    const { batch, semester, academicYear, startDate, endDate } = req.query;

    const matchQuery = {};
    if (batch) matchQuery.batch = batch;
    if (semester) matchQuery.semester = semester;
    if (academicYear) matchQuery.academicYear = academicYear;
    if (startDate && endDate) {
      matchQuery.gradedAt = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }

    const performanceStats = await Grade.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalGrades: { $sum: 1 },
          averagePercentage: { $avg: '$percentage' },
          averageGPA: { $avg: '$gpa' },
          passedCount: {
            $sum: { $cond: [{ $gte: ['$percentage', 50] }, 1, 0] }
          }
        }
      }
    ]);

    const gradeDistribution = await Grade.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$grade',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const topPerformers = await Grade.aggregate([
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
          student: {
            firstName: 1,
            lastName: 1,
            studentId: 1
          },
          averageGPA: { $round: ['$averageGPA', 2] },
          totalGrades: 1
        }
      }
    ]);

    res.json({
      performanceStats: performanceStats[0] || {
        totalGrades: 0,
        averagePercentage: 0,
        averageGPA: 0,
        passedCount: 0
      },
      gradeDistribution,
      topPerformers
    });
  } catch (error) {
    console.error('Get performance reports error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/grades/:id
// @desc    Delete grade record
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const grade = await Grade.findById(req.params.id);
    if (!grade) {
      return res.status(404).json({ message: 'Grade record not found' });
    }

    await Grade.findByIdAndDelete(req.params.id);

    res.json({ message: 'Grade record deleted successfully' });
  } catch (error) {
    console.error('Delete grade error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;