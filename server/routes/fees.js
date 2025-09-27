const express = require('express');
const { body, validationResult } = require('express-validator');
const Fee = require('../models/Fee');
const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/fees
// @desc    Get fee records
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
      startDate,
      endDate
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
    if (startDate && endDate) {
      query.dueDate = { 
        $gte: new Date(startDate), 
        $lte: new Date(endDate) 
      };
    }

    const fees = await Fee.find(query)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('collectedBy', 'firstName lastName')
      .sort({ dueDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Fee.countDocuments(query);

    res.json({
      fees,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get fees error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/fees
// @desc    Create fee record
// @access  Private (Admin only)
router.post('/', auth, authorize('admin'), [
  body('student').isMongoId().withMessage('Valid student ID is required'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('amount').isFloat({ min: 0 }).withMessage('Amount must be non-negative'),
  body('dueDate').isISO8601().withMessage('Valid due date is required'),
  body('feeType').optional().isIn(['tuition', 'registration', 'library', 'lab', 'exam', 'other'])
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
      amount,
      dueDate,
      feeType = 'tuition',
      installmentNumber = 1,
      totalInstallments = 1,
      remarks
    } = req.body;

    // Check if student exists
    const studentExists = await User.findById(student);
    if (!studentExists || studentExists.role !== 'student') {
      return res.status(404).json({ message: 'Student not found' });
    }

    const fee = new Fee({
      student,
      course,
      batch,
      amount,
      dueDate: new Date(dueDate),
      feeType,
      installmentNumber,
      totalInstallments,
      remarks,
      status: 'pending'
    });

    await fee.save();

    const populatedFee = await Fee.findById(fee._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code');

    res.status(201).json({
      message: 'Fee record created successfully',
      fee: populatedFee
    });
  } catch (error) {
    console.error('Create fee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/fees/:id/pay
// @desc    Mark fee as paid
// @access  Private (Admin only)
router.put('/:id/pay', auth, authorize('admin'), [
  body('paidDate').optional().isISO8601(),
  body('paymentMethod').optional().isIn(['cash', 'card', 'bank_transfer', 'online', 'cheque']),
  body('transactionId').optional().trim(),
  body('remarks').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const fee = await Fee.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    if (fee.status === 'paid') {
      return res.status(400).json({ message: 'Fee is already paid' });
    }

    const {
      paidDate = new Date(),
      paymentMethod = 'cash',
      transactionId,
      remarks
    } = req.body;

    fee.status = 'paid';
    fee.paidDate = new Date(paidDate);
    fee.paymentMethod = paymentMethod;
    fee.collectedBy = req.user._id;
    fee.receiptNumber = `RCP${Date.now()}${Math.floor(Math.random() * 1000)}`;
    
    if (transactionId) fee.transactionId = transactionId;
    if (remarks) fee.remarks = remarks;

    await fee.save();

    const populatedFee = await Fee.findById(fee._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('collectedBy', 'firstName lastName');

    res.json({
      message: 'Fee marked as paid successfully',
      fee: populatedFee
    });
  } catch (error) {
    console.error('Mark fee paid error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/fees/:id
// @desc    Update fee record
// @access  Private (Admin only)
router.put('/:id', auth, authorize('admin'), [
  body('amount').optional().isFloat({ min: 0 }),
  body('dueDate').optional().isISO8601(),
  body('status').optional().isIn(['pending', 'paid', 'overdue', 'partial', 'waived'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const fee = await Fee.findById(req.params.id);
    if (!fee) {
      return res.status(404).json({ message: 'Fee record not found' });
    }

    const { amount, dueDate, status, remarks, lateFee, discount } = req.body;

    if (amount !== undefined) fee.amount = amount;
    if (dueDate) fee.dueDate = new Date(dueDate);
    if (status) fee.status = status;
    if (remarks) fee.remarks = remarks;
    if (lateFee !== undefined) fee.lateFee = lateFee;
    if (discount !== undefined) fee.discount = discount;

    await fee.save();

    const populatedFee = await Fee.findById(fee._id)
      .populate('student', 'firstName lastName studentId email')
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('collectedBy', 'firstName lastName');

    res.json({
      message: 'Fee record updated successfully',
      fee: populatedFee
    });
  } catch (error) {
    console.error('Update fee error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/fees/student/:studentId
// @desc    Get fees for a specific student
// @access  Private
router.get('/student/:studentId', auth, async (req, res) => {
  try {
    const { studentId } = req.params;
    const { status, course, batch } = req.query;

    // Check permissions
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const query = { student: studentId };
    if (status) query.status = status;
    if (course) query.course = course;
    if (batch) query.batch = batch;

    const fees = await Fee.find(query)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('collectedBy', 'firstName lastName')
      .sort({ dueDate: -1 });

    // Calculate totals
    const totalAmount = fees.reduce((sum, fee) => sum + fee.amount, 0);
    const paidAmount = fees
      .filter(fee => fee.status === 'paid')
      .reduce((sum, fee) => sum + fee.totalAmount, 0);
    const pendingAmount = totalAmount - paidAmount;

    res.json({
      fees,
      summary: {
        totalAmount,
        paidAmount,
        pendingAmount,
        totalFees: fees.length,
        paidFees: fees.filter(f => f.status === 'paid').length,
        pendingFees: fees.filter(f => f.status === 'pending').length,
        overdueFees: fees.filter(f => f.status === 'overdue').length
      }
    });
  } catch (error) {
    console.error('Get student fees error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/fees/reports/summary
// @desc    Get fee summary report
// @access  Private (Admin only)
router.get('/reports/summary', auth, authorize('admin'), async (req, res) => {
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

    const summary = await Fee.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$amount' }
        }
      }
    ]);

    const totalFees = await Fee.countDocuments(matchQuery);
    const totalAmount = await Fee.aggregate([
      { $match: matchQuery },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    const paidFees = summary.find(s => s._id === 'paid') || { count: 0, totalAmount: 0 };
    const pendingFees = summary.find(s => s._id === 'pending') || { count: 0, totalAmount: 0 };
    const overdueFees = summary.find(s => s._id === 'overdue') || { count: 0, totalAmount: 0 };

    res.json({
      totalFees,
      totalAmount: totalAmount[0]?.total || 0,
      paidFees: paidFees.count,
      paidAmount: paidFees.totalAmount,
      pendingFees: pendingFees.count,
      pendingAmount: pendingFees.totalAmount,
      overdueFees: overdueFees.count,
      overdueAmount: overdueFees.totalAmount,
      collectionRate: totalAmount[0]?.total > 0 ? 
        Math.round((paidFees.totalAmount / totalAmount[0].total) * 100) : 0
    });
  } catch (error) {
    console.error('Get fee summary error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/fees/bulk-create
// @desc    Create bulk fee records
// @access  Private (Admin only)
router.post('/bulk-create', auth, authorize('admin'), [
  body('fees').isArray().withMessage('Fees array is required'),
  body('fees.*.student').isMongoId().withMessage('Valid student ID is required'),
  body('fees.*.course').isMongoId().withMessage('Valid course ID is required'),
  body('fees.*.batch').isMongoId().withMessage('Valid batch ID is required'),
  body('fees.*.amount').isFloat({ min: 0 }).withMessage('Amount must be non-negative'),
  body('fees.*.dueDate').isISO8601().withMessage('Valid due date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { fees } = req.body;
    const createdFees = [];
    const errors = [];

    for (const feeData of fees) {
      try {
        const fee = new Fee({
          ...feeData,
          dueDate: new Date(feeData.dueDate),
          status: 'pending'
        });
        
        await fee.save();
        createdFees.push(fee);
      } catch (error) {
        errors.push(`Error creating fee for student ${feeData.student}: ${error.message}`);
      }
    }

    res.status(201).json({
      message: `Bulk fees created. ${createdFees.length} records created.`,
      recordsCreated: createdFees.length,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (error) {
    console.error('Bulk create fees error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;