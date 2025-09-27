const express = require('express');
const { body, validationResult } = require('express-validator');
const Certificate = require('../models/Certificate');
const User = require('../models/User');
const Course = require('../models/Course');
const Grade = require('../models/Grade');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/certificates
// @desc    Get certificates
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      student, 
      course, 
      batch, 
      status,
      academicYear 
    } = req.query;

    const query = {};
    
    // Role-based filtering
    if (req.user.role === 'student') {
      query.student = req.user._id;
    }

    if (student) query.student = student;
    if (course) query.course = course;
    if (batch) query.batch = batch;
    if (status) query.status = status;
    if (academicYear) query.academicYear = academicYear;

    const certificates = await Certificate.find(query)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName')
      .sort({ completionDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Certificate.countDocuments(query);

    res.json({
      certificates,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get certificates error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/certificates/:id
// @desc    Get certificate by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code description')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName');

    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    // Check permissions
    if (req.user.role === 'student' && certificate.student._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(certificate);
  } catch (error) {
    console.error('Get certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/certificates
// @desc    Create certificate
// @access  Private (Admin/Teacher)
router.post('/', auth, authorize('admin', 'teacher'), [
  body('student').isMongoId().withMessage('Valid student ID is required'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('completionDate').isISO8601().withMessage('Valid completion date is required'),
  body('finalGrade').isIn(['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F']),
  body('finalGPA').isFloat({ min: 0, max: 4 }).withMessage('GPA must be between 0 and 4'),
  body('totalMarks').isInt({ min: 1 }).withMessage('Total marks must be at least 1'),
  body('obtainedMarks').isInt({ min: 0 }).withMessage('Obtained marks must be non-negative')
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
      completionDate,
      finalGrade,
      finalGPA,
      totalMarks,
      obtainedMarks,
      template = 'default',
      remarks
    } = req.body;

    // Check if student exists and is enrolled in the course
    const studentExists = await User.findById(student);
    if (!studentExists || studentExists.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    const courseExists = await Course.findOne({
      _id: course,
      'enrolledStudents.student': student
    });
    if (!courseExists) {
      return res.status(400).json({ message: 'Student is not enrolled in this course' });
    }

    // Check if teacher has access to this course
    if (req.user.role === 'teacher') {
      if (courseExists.instructor.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    // Check if certificate already exists
    const existingCertificate = await Certificate.findOne({
      student,
      course,
      status: { $in: ['pending', 'approved', 'issued'] }
    });
    if (existingCertificate) {
      return res.status(400).json({ message: 'Certificate already exists for this student and course' });
    }

    // Calculate percentage
    const percentage = Math.round((obtainedMarks / totalMarks) * 100 * 100) / 100;

    const certificate = new Certificate({
      student,
      course,
      batch,
      title: `${courseExists.title} - Certificate of Completion`,
      completionDate: new Date(completionDate),
      finalGrade,
      finalGPA,
      totalMarks,
      obtainedMarks,
      percentage,
      template,
      remarks,
      status: req.user.role === 'admin' ? 'approved' : 'pending'
    });

    if (req.user.role === 'admin') {
      certificate.approvedBy = req.user._id;
      certificate.approvedAt = new Date();
    }

    await certificate.save();

    const populatedCertificate = await Certificate.findById(certificate._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('approvedBy', 'firstName lastName');

    res.status(201).json({
      message: 'Certificate created successfully',
      certificate: populatedCertificate
    });
  } catch (error) {
    console.error('Create certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/certificates/:id/approve
// @desc    Approve certificate
// @access  Private (Admin only)
router.put('/:id/approve', auth, authorize('admin'), async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);
    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    if (certificate.status !== 'pending') {
      return res.status(400).json({ message: 'Certificate is not in pending status' });
    }

    certificate.status = 'approved';
    certificate.approvedBy = req.user._id;
    certificate.approvedAt = new Date();

    await certificate.save();

    const populatedCertificate = await Certificate.findById(certificate._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('approvedBy', 'firstName lastName');

    res.json({
      message: 'Certificate approved successfully',
      certificate: populatedCertificate
    });
  } catch (error) {
    console.error('Approve certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/certificates/:id/issue
// @desc    Issue certificate
// @access  Private (Admin only)
router.put('/:id/issue', auth, authorize('admin'), async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);
    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    if (certificate.status !== 'approved') {
      return res.status(400).json({ message: 'Certificate must be approved before issuing' });
    }

    certificate.status = 'issued';
    certificate.issuedBy = req.user._id;
    certificate.issuedAt = new Date();
    certificate.downloadUrl = `/api/certificates/${certificate._id}/download`;

    await certificate.save();

    const populatedCertificate = await Certificate.findById(certificate._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName');

    res.json({
      message: 'Certificate issued successfully',
      certificate: populatedCertificate
    });
  } catch (error) {
    console.error('Issue certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/certificates/:id
// @desc    Update certificate
// @access  Private (Admin only)
router.put('/:id', auth, authorize('admin'), [
  body('finalGrade').optional().isIn(['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F']),
  body('finalGPA').optional().isFloat({ min: 0, max: 4 }),
  body('status').optional().isIn(['pending', 'approved', 'issued', 'revoked'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const certificate = await Certificate.findById(req.params.id);
    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    const { finalGrade, finalGPA, status, remarks } = req.body;

    if (finalGrade) certificate.finalGrade = finalGrade;
    if (finalGPA) certificate.finalGPA = finalGPA;
    if (status) certificate.status = status;
    if (remarks !== undefined) certificate.remarks = remarks;

    await certificate.save();

    const populatedCertificate = await Certificate.findById(certificate._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName');

    res.json({
      message: 'Certificate updated successfully',
      certificate: populatedCertificate
    });
  } catch (error) {
    console.error('Update certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/certificates/verify/:verificationCode
// @desc    Verify certificate
// @access  Public
router.get('/verify/:verificationCode', async (req, res) => {
  try {
    const { verificationCode } = req.params;

    const certificate = await Certificate.findOne({ verificationCode })
      .populate('student', 'firstName lastName studentId')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName');

    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found or invalid verification code' });
    }

    res.json({
      valid: true,
      certificate: {
        certificateNumber: certificate.certificateNumber,
        student: certificate.student,
        course: certificate.course,
        batch: certificate.batch,
        completionDate: certificate.completionDate,
        finalGrade: certificate.finalGrade,
        finalGPA: certificate.finalGPA,
        status: certificate.status,
        issuedBy: certificate.issuedBy,
        issuedAt: certificate.issuedAt
      }
    });
  } catch (error) {
    console.error('Verify certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/certificates/student/:studentId
// @desc    Get certificates for a specific student
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
  try {
    const { studentId } = req.params;

    // Check permissions
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const certificates = await Certificate.find({ student: studentId })
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('issuedBy', 'firstName lastName')
      .populate('approvedBy', 'firstName lastName')
      .sort({ completionDate: -1 });

    res.json(certificates);
  } catch (error) {
    console.error('Get student certificates error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/certificates/stats/overview
// @desc    Get certificate statistics
// @access  Private (Admin)
router.get('/stats/overview', auth, authorize('admin'), async (req, res) => {
  try {
    const totalCertificates = await Certificate.countDocuments();
    const pendingCertificates = await Certificate.countDocuments({ status: 'pending' });
    const approvedCertificates = await Certificate.countDocuments({ status: 'approved' });
    const issuedCertificates = await Certificate.countDocuments({ status: 'issued' });
    const revokedCertificates = await Certificate.countDocuments({ status: 'revoked' });

    const certificatesByGrade = await Certificate.aggregate([
      { $group: { _id: '$finalGrade', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const certificatesByCourse = await Certificate.aggregate([
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'course' } },
      { $unwind: '$course' },
      { $project: { courseName: '$course.title', count: 1 } },
      { $sort: { count: -1 } },
      { $limit: 10 }
    ]);

    // Recent certificates (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentCertificates = await Certificate.countDocuments({
      createdAt: { $gte: thirtyDaysAgo }
    });

    res.json({
      totalCertificates,
      pendingCertificates,
      approvedCertificates,
      issuedCertificates,
      revokedCertificates,
      recentCertificates,
      certificatesByGrade,
      certificatesByCourse
    });
  } catch (error) {
    console.error('Get certificate stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/certificates/:id
// @desc    Delete certificate
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const certificate = await Certificate.findById(req.params.id);
    if (!certificate) {
      return res.status(404).json({ message: 'Certificate not found' });
    }

    await Certificate.findByIdAndDelete(req.params.id);

    res.json({ message: 'Certificate deleted successfully' });
  } catch (error) {
    console.error('Delete certificate error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;