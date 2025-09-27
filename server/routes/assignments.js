const express = require('express');
const { body, validationResult } = require('express-validator');
const Assignment = require('../models/Assignment');
const Course = require('../models/Course');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/assignments
// @desc    Get assignments
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      course, 
      batch, 
      type, 
      instructor,
      status = 'active'
    } = req.query;

    const query = {};
    
    // Role-based filtering
    if (req.user.role === 'student') {
      // Students can only see assignments for their enrolled courses
      const studentCourses = await Course.find({
        'enrolledStudents.student': req.user._id,
        isActive: true
      }).select('_id');
      query.course = { $in: studentCourses.map(c => c._id) };
    } else if (req.user.role === 'teacher') {
      // Teachers can only see their own assignments
      query.instructor = req.user._id;
    }

    if (course) query.course = course;
    if (batch) query.batch = batch;
    if (type) query.type = type;
    if (instructor) query.instructor = instructor;
    if (status === 'active') query.isActive = true;

    const assignments = await Assignment.find(query)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName')
      .sort({ dueDate: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Assignment.countDocuments(query);

    res.json({
      assignments,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get assignments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/assignments/:id
// @desc    Get assignment by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('course', 'title code description')
      .populate('batch', 'name code')
      .populate('instructor', 'firstName lastName email employeeId')
      .populate('createdBy', 'firstName lastName')
      .populate('submissions.student', 'firstName lastName studentId')
      .populate('submissions.gradedBy', 'firstName lastName');

    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check permissions
    if (req.user.role === 'student') {
      const isEnrolled = await Course.findOne({
        _id: assignment.course._id,
        'enrolledStudents.student': req.user._id
      });
      if (!isEnrolled) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (req.user.role === 'teacher' && assignment.instructor._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(assignment);
  } catch (error) {
    console.error('Get assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/assignments
// @desc    Create assignment
// @access  Private (Teacher/Admin)
router.post('/', auth, authorize('teacher', 'admin'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('dueDate').isISO8601().withMessage('Valid due date is required'),
  body('maxMarks').isInt({ min: 1 }).withMessage('Max marks must be at least 1'),
  body('type').optional().isIn(['assignment', 'project', 'quiz', 'exam', 'homework'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      course,
      batch,
      dueDate,
      maxMarks,
      weightage = 10,
      type = 'assignment',
      instructions,
      allowLateSubmission = false,
      latePenalty = 0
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

    const assignment = new Assignment({
      title,
      description,
      course,
      batch,
      instructor: req.user.role === 'teacher' ? req.user._id : req.body.instructor,
      dueDate: new Date(dueDate),
      maxMarks,
      weightage,
      type,
      instructions,
      allowLateSubmission,
      latePenalty,
      createdBy: req.user._id
    });

    await assignment.save();

    const populatedAssignment = await Assignment.findById(assignment._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Assignment created successfully',
      assignment: populatedAssignment
    });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/assignments/:id
// @desc    Update assignment
// @access  Private (Teacher/Admin)
router.put('/:id', auth, authorize('teacher', 'admin'), [
  body('title').optional().trim().isLength({ min: 3 }),
  body('description').optional().trim().isLength({ min: 10 }),
  body('maxMarks').optional().isInt({ min: 1 }),
  body('weightage').optional().isInt({ min: 0, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && assignment.instructor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, dueDate, maxMarks, weightage, instructions, allowLateSubmission, latePenalty } = req.body;

    if (title) assignment.title = title;
    if (description) assignment.description = description;
    if (dueDate) assignment.dueDate = new Date(dueDate);
    if (maxMarks) assignment.maxMarks = maxMarks;
    if (weightage !== undefined) assignment.weightage = weightage;
    if (instructions !== undefined) assignment.instructions = instructions;
    if (allowLateSubmission !== undefined) assignment.allowLateSubmission = allowLateSubmission;
    if (latePenalty !== undefined) assignment.latePenalty = latePenalty;

    await assignment.save();

    const populatedAssignment = await Assignment.findById(assignment._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Assignment updated successfully',
      assignment: populatedAssignment
    });
  } catch (error) {
    console.error('Update assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/assignments/:id/submit
// @desc    Submit assignment
// @access  Private (Student)
router.post('/:id/submit', auth, authorize('student'), [
  body('content').optional().trim(),
  body('attachments').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    if (!assignment.isActive) {
      return res.status(400).json({ message: 'Assignment is not active' });
    }

    // Check if student is enrolled in the course
    const isEnrolled = await Course.findOne({
      _id: assignment.course,
      'enrolledStudents.student': req.user._id
    });
    if (!isEnrolled) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Check if already submitted
    const existingSubmission = assignment.submissions.find(
      sub => sub.student.toString() === req.user._id.toString()
    );
    if (existingSubmission) {
      return res.status(400).json({ message: 'Assignment already submitted' });
    }

    // Check due date
    const now = new Date();
    const isLate = now > assignment.dueDate;
    if (isLate && !assignment.allowLateSubmission) {
      return res.status(400).json({ message: 'Assignment submission deadline has passed' });
    }

    const { content, attachments = [] } = req.body;

    const submission = {
      student: req.user._id,
      submittedAt: now,
      content,
      attachments,
      isLate,
      status: 'submitted'
    };

    assignment.submissions.push(submission);
    await assignment.save();

    res.status(201).json({
      message: 'Assignment submitted successfully',
      submission: {
        ...submission,
        student: req.user._id
      }
    });
  } catch (error) {
    console.error('Submit assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/assignments/:id/grade/:submissionId
// @desc    Grade assignment submission
// @access  Private (Teacher/Admin)
router.put('/:id/grade/:submissionId', auth, authorize('teacher', 'admin'), [
  body('marks').isInt({ min: 0 }).withMessage('Marks must be non-negative'),
  body('feedback').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && assignment.instructor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const submission = assignment.submissions.id(req.params.submissionId);
    if (!submission) {
      return res.status(404).json({ message: 'Submission not found' });
    }

    const { marks, feedback } = req.body;

    if (marks > assignment.maxMarks) {
      return res.status(400).json({ message: 'Marks cannot exceed maximum marks' });
    }

    submission.marks = marks;
    submission.feedback = feedback;
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();
    submission.status = 'graded';

    await assignment.save();

    const populatedAssignment = await Assignment.findById(assignment._id)
      .populate('submissions.student', 'firstName lastName studentId')
      .populate('submissions.gradedBy', 'firstName lastName');

    res.json({
      message: 'Assignment graded successfully',
      assignment: populatedAssignment
    });
  } catch (error) {
    console.error('Grade assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/assignments/student/:studentId
// @desc    Get assignments for a specific student
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
  try {
    const { studentId } = req.params;

    // Check permissions
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Get student's enrolled courses
    const studentCourses = await Course.find({
      'enrolledStudents.student': studentId,
      isActive: true
    }).select('_id');

    const assignments = await Assignment.find({
      course: { $in: studentCourses.map(c => c._id) },
      isActive: true
    })
    .populate('course', 'title code')
    .populate('batch', 'name code')
    .populate('instructor', 'firstName lastName')
    .sort({ dueDate: 1 });

    // Add submission status for each assignment
    const assignmentsWithStatus = assignments.map(assignment => {
      const submission = assignment.submissions.find(
        sub => sub.student.toString() === studentId
      );
      
      return {
        ...assignment.toObject(),
        submissionStatus: submission ? {
          submitted: true,
          submittedAt: submission.submittedAt,
          marks: submission.marks,
          feedback: submission.feedback,
          isLate: submission.isLate,
          status: submission.status
        } : {
          submitted: false
        }
      };
    });

    res.json(assignmentsWithStatus);
  } catch (error) {
    console.error('Get student assignments error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/assignments/:id
// @desc    Delete assignment
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ message: 'Assignment not found' });
    }

    assignment.isActive = false;
    await assignment.save();

    res.json({ message: 'Assignment deleted successfully' });
  } catch (error) {
    console.error('Delete assignment error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;