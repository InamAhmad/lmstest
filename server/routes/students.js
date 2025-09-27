const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/students
// @desc    Get all students
// @access  Private (Admin/Teacher)
router.get('/', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const { page = 1, limit = 10, search, batch } = req.query;
    
    const query = { role: 'student', isActive: true };
    if (batch) query.batch = batch;
    if (search) {
      query.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } }
      ];
    }

    const students = await User.find(query)
      .populate('batch', 'name code')
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(query);

    res.json({
      students,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get students error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/students/:id
// @desc    Get student by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const student = await User.findById(req.params.id)
      .populate('batch', 'name code startDate endDate')
      .select('-password');

    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get enrolled courses
    const enrolledCourses = await Course.find({
      'enrolledStudents.student': student._id,
      isActive: true
    }).populate('instructor', 'firstName lastName');

    res.json({
      student,
      enrolledCourses
    });
  } catch (error) {
    console.error('Get student error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/students
// @desc    Create new student
// @access  Private (Admin only)
router.post('/', auth, authorize('admin'), [
  body('firstName').trim().isLength({ min: 2 }).withMessage('First name must be at least 2 characters'),
  body('lastName').trim().isLength({ min: 2 }).withMessage('Last name must be at least 2 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').optional().trim(),
  body('dateOfBirth').optional().isISO8601(),
  body('batch').optional().isMongoId()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { firstName, lastName, email, password, phone, dateOfBirth, batch } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Create new student
    const student = new User({
      firstName,
      lastName,
      email,
      password,
      role: 'student',
      phone,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : undefined,
      batch,
      enrollmentDate: new Date()
    });

    student.studentId = student.generateStudentId();
    await student.save();

    const populatedStudent = await User.findById(student._id)
      .populate('batch', 'name code')
      .select('-password');

    res.status(201).json({
      message: 'Student created successfully',
      student: populatedStudent
    });
  } catch (error) {
    console.error('Create student error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/students/:id
// @desc    Update student
// @access  Private (Admin or own profile)
router.put('/:id', auth, [
  body('firstName').optional().trim().isLength({ min: 2 }),
  body('lastName').optional().trim().isLength({ min: 2 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('phone').optional().trim(),
  body('dateOfBirth').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { firstName, lastName, email, phone, dateOfBirth, address } = req.body;
    const updateData = {};

    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (email) updateData.email = email;
    if (phone) updateData.phone = phone;
    if (dateOfBirth) updateData.dateOfBirth = new Date(dateOfBirth);
    if (address) updateData.address = address;

    const updatedStudent = await User.findByIdAndUpdate(
      req.params.id,
      updateData,
      { new: true, runValidators: true }
    ).populate('batch', 'name code').select('-password');

    res.json({
      message: 'Student updated successfully',
      student: updatedStudent
    });
  } catch (error) {
    console.error('Update student error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/students/:id/assign-batch
// @desc    Assign student to batch
// @access  Private (Admin only)
router.put('/:id/assign-batch', auth, authorize('admin'), [
  body('batchId').isMongoId().withMessage('Valid batch ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    const batch = await Batch.findById(req.body.batchId);
    if (!batch) {
      return res.status(404).json({ message: 'Batch not found' });
    }

    student.batch = req.body.batchId;
    await student.save();

    // Add to batch enrolled students if not already there
    if (!batch.enrolledStudents.includes(student._id)) {
      batch.enrolledStudents.push(student._id);
      await batch.save();
    }

    const updatedStudent = await User.findById(student._id)
      .populate('batch', 'name code')
      .select('-password');

    res.json({
      message: 'Student assigned to batch successfully',
      student: updatedStudent
    });
  } catch (error) {
    console.error('Assign batch error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/students/:id/courses
// @desc    Get student's enrolled courses
// @access  Private
router.get('/:id/courses', auth, async (req, res) => {
  try {
    const student = await User.findById(req.params.id);
    if (!student || student.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    // Check permissions
    if (req.user.role !== 'admin' && req.user._id.toString() !== req.params.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const courses = await Course.find({
      'enrolledStudents.student': student._id,
      isActive: true
    })
    .populate('instructor', 'firstName lastName email')
    .select('title code description category level fee startDate endDate enrolledStudents');

    res.json(courses);
  } catch (error) {
    console.error('Get student courses error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/students/stats/overview
// @desc    Get student statistics
// @access  Private (Admin)
router.get('/stats/overview', auth, authorize('admin'), async (req, res) => {
  try {
    const totalStudents = await User.countDocuments({ role: 'student', isActive: true });
    const studentsWithBatch = await User.countDocuments({ 
      role: 'student', 
      isActive: true, 
      batch: { $exists: true, $ne: null } 
    });
    const studentsWithoutBatch = totalStudents - studentsWithBatch;

    // Recent enrollments (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentEnrollments = await User.countDocuments({
      role: 'student',
      enrollmentDate: { $gte: thirtyDaysAgo }
    });

    // Students by batch
    const studentsByBatch = await User.aggregate([
      { $match: { role: 'student', isActive: true, batch: { $exists: true } } },
      { $group: { _id: '$batch', count: { $sum: 1 } } },
      { $lookup: { from: 'batches', localField: '_id', foreignField: '_id', as: 'batch' } },
      { $unwind: '$batch' },
      { $project: { batchName: '$batch.name', batchCode: '$batch.code', count: 1 } },
      { $sort: { count: -1 } }
    ]);

    res.json({
      totalStudents,
      studentsWithBatch,
      studentsWithoutBatch,
      recentEnrollments,
      studentsByBatch
    });
  } catch (error) {
    console.error('Get student stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;