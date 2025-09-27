const express = require('express');
const { body, validationResult } = require('express-validator');
const Course = require('../models/Course');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/courses
// @desc    Get all courses
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, category, level, search, instructor } = req.query;
    
    const query = { isActive: true };
    if (category) query.category = category;
    if (level) query.level = level;
    if (instructor) query.instructor = instructor;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } }
      ];
    }

    const courses = await Course.find(query)
      .populate('instructor', 'firstName lastName email employeeId')
      .populate('enrolledStudents.student', 'firstName lastName studentId')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Course.countDocuments(query);

    res.json({
      courses,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get courses error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/courses/:id
// @desc    Get course by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const course = await Course.findById(req.params.id)
      .populate('instructor', 'firstName lastName email employeeId department')
      .populate('enrolledStudents.student', 'firstName lastName studentId email')
      .populate('prerequisites', 'title code');

    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    res.json(course);
  } catch (error) {
    console.error('Get course error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/courses
// @desc    Create new course
// @access  Private (Admin/Teacher)
router.post('/', auth, authorize('admin', 'teacher'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('code').trim().isLength({ min: 3 }).withMessage('Code must be at least 3 characters'),
  body('category').isIn(['Programming', 'Mathematics', 'Science', 'Language', 'Arts', 'Business', 'Engineering', 'Other']),
  body('level').isIn(['Beginner', 'Intermediate', 'Advanced']),
  body('duration').isInt({ min: 1 }).withMessage('Duration must be at least 1 week'),
  body('credits').isInt({ min: 1 }).withMessage('Credits must be at least 1'),
  body('fee').isFloat({ min: 0 }).withMessage('Fee cannot be negative'),
  body('maxStudents').isInt({ min: 1 }).withMessage('Max students must be at least 1'),
  body('startDate').isISO8601().withMessage('Invalid start date'),
  body('endDate').isISO8601().withMessage('Invalid end date'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title, description, code, category, level, duration, credits, fee,
      maxStudents, startDate, endDate, learningOutcomes, syllabus, prerequisites
    } = req.body;

    // Check if course code already exists
    const existingCourse = await Course.findOne({ code: code.toUpperCase() });
    if (existingCourse) {
      return res.status(400).json({ message: 'Course code already exists' });
    }

    // Set instructor based on role
    let instructor = req.body.instructor;
    if (req.user.role === 'teacher' && !instructor) {
      instructor = req.user._id;
    }

    const course = new Course({
      title,
      description,
      code: code.toUpperCase(),
      category,
      level,
      duration,
      credits,
      fee,
      maxStudents,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      instructor,
      learningOutcomes: learningOutcomes || [],
      syllabus: syllabus || [],
      prerequisites: prerequisites || []
    });

    await course.save();

    const populatedCourse = await Course.findById(course._id)
      .populate('instructor', 'firstName lastName email employeeId');

    res.status(201).json({
      message: 'Course created successfully',
      course: populatedCourse
    });
  } catch (error) {
    console.error('Create course error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/courses/:id
// @desc    Update course
// @access  Private (Admin/Teacher - own courses)
router.put('/:id', auth, authorize('admin', 'teacher'), [
  body('title').optional().trim().isLength({ min: 3 }),
  body('description').optional().trim().isLength({ min: 10 }),
  body('duration').optional().isInt({ min: 1 }),
  body('credits').optional().isInt({ min: 1 }),
  body('fee').optional().isFloat({ min: 0 }),
  body('maxStudents').optional().isInt({ min: 1 }),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && course.instructor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const updateData = {};
    const allowedFields = ['title', 'description', 'duration', 'credits', 'fee', 'maxStudents', 'learningOutcomes', 'syllabus'];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    const updatedCourse = await Course.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('instructor', 'firstName lastName email employeeId');

    res.json({
      message: 'Course updated successfully',
      course: updatedCourse
    });
  } catch (error) {
    console.error('Update course error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/courses/:id
// @desc    Delete course (soft delete)
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    course.isActive = false;
    await course.save();

    res.json({ message: 'Course deactivated successfully' });
  } catch (error) {
    console.error('Delete course error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/courses/:id/enroll
// @desc    Enroll student in course
// @access  Private (Admin/Student)
router.post('/:id/enroll', auth, authorize('admin', 'student'), async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    if (!course.isActive) {
      return res.status(400).json({ message: 'Course is not active' });
    }

    // Determine student ID
    let studentId = req.body.studentId;
    if (req.user.role === 'student') {
      studentId = req.user._id;
    }

    if (!studentId) {
      return res.status(400).json({ message: 'Student ID is required' });
    }

    // Check if already enrolled
    const existingEnrollment = course.enrolledStudents.find(
      enrollment => enrollment.student.toString() === studentId.toString()
    );

    if (existingEnrollment) {
      return res.status(400).json({ message: 'Student is already enrolled in this course' });
    }

    // Check if course is full
    if (course.enrolledStudents.length >= course.maxStudents) {
      return res.status(400).json({ message: 'Course is full' });
    }

    // Add enrollment
    course.enrolledStudents.push({
      student: studentId,
      enrollmentDate: new Date(),
      status: 'enrolled'
    });

    await course.save();

    res.json({ message: 'Student enrolled successfully' });
  } catch (error) {
    console.error('Enroll student error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/courses/:id/unenroll/:studentId
// @desc    Unenroll student from course
// @access  Private (Admin)
router.delete('/:id/unenroll/:studentId', auth, authorize('admin'), async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.status(404).json({ message: 'Course not found' });
    }

    course.enrolledStudents = course.enrolledStudents.filter(
      enrollment => enrollment.student.toString() !== req.params.studentId
    );

    await course.save();

    res.json({ message: 'Student unenrolled successfully' });
  } catch (error) {
    console.error('Unenroll student error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/courses/stats/overview
// @desc    Get course statistics
// @access  Private (Admin)
router.get('/stats/overview', auth, authorize('admin'), async (req, res) => {
  try {
    const totalCourses = await Course.countDocuments();
    const activeCourses = await Course.countDocuments({ isActive: true });
    const totalEnrollments = await Course.aggregate([
      { $match: { isActive: true } },
      { $project: { enrollmentCount: { $size: '$enrolledStudents' } } },
      { $group: { _id: null, total: { $sum: '$enrollmentCount' } } }
    ]);

    const coursesByCategory = await Course.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      totalCourses,
      activeCourses,
      totalEnrollments: totalEnrollments[0]?.total || 0,
      coursesByCategory
    });
  } catch (error) {
    console.error('Get course stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;