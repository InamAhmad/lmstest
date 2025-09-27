const express = require('express');
const { body, validationResult } = require('express-validator');
const Timetable = require('../models/Timetable');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/timetables
// @desc    Get timetable records
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      batch, 
      course, 
      instructor, 
      dayOfWeek,
      room 
    } = req.query;

    const query = { isActive: true };
    
    // Role-based filtering
    if (req.user.role === 'student') {
      // Students can only see their batch timetable
      const student = await User.findById(req.user._id).populate('batch');
      if (student.batch) {
        query.batch = student.batch._id;
      } else {
        return res.json({ timetables: [], totalPages: 0, currentPage: 1, total: 0 });
      }
    } else if (req.user.role === 'teacher') {
      // Teachers can only see their own classes
      query.instructor = req.user._id;
    }

    if (batch) query.batch = batch;
    if (course) query.course = course;
    if (instructor) query.instructor = instructor;
    if (dayOfWeek) query.dayOfWeek = dayOfWeek;
    if (room) query.room = { $regex: room, $options: 'i' };

    const timetables = await Timetable.find(query)
      .populate('batch', 'name code')
      .populate('course', 'title code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName')
      .sort({ dayOfWeek: 1, startTime: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Timetable.countDocuments(query);

    res.json({
      timetables,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get timetables error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/timetables
// @desc    Create timetable entry
// @access  Private (Admin/Teacher)
router.post('/', auth, authorize('admin', 'teacher'), [
  body('batch').isMongoId().withMessage('Valid batch ID is required'),
  body('course').isMongoId().withMessage('Valid course ID is required'),
  body('instructor').isMongoId().withMessage('Valid instructor ID is required'),
  body('dayOfWeek').isIn(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']),
  body('startTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid start time format'),
  body('endTime').matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid end time format'),
  body('room').trim().isLength({ min: 1 }).withMessage('Room is required'),
  body('startDate').isISO8601().withMessage('Valid start date is required'),
  body('endDate').isISO8601().withMessage('Valid end date is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      batch,
      course,
      instructor,
      dayOfWeek,
      startTime,
      endTime,
      room,
      session = 'morning',
      startDate,
      endDate,
      notes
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

    // Check for time conflicts
    const conflictQuery = {
      batch,
      dayOfWeek,
      isActive: true,
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    };

    const conflict = await Timetable.findOne(conflictQuery);
    if (conflict) {
      return res.status(400).json({ 
        message: 'Time conflict detected with existing timetable entry' 
      });
    }

    const timetable = new Timetable({
      batch,
      course,
      instructor,
      dayOfWeek,
      startTime,
      endTime,
      room,
      session,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      notes,
      createdBy: req.user._id
    });

    await timetable.save();

    const populatedTimetable = await Timetable.findById(timetable._id)
      .populate('batch', 'name code')
      .populate('course', 'title code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Timetable entry created successfully',
      timetable: populatedTimetable
    });
  } catch (error) {
    console.error('Create timetable error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/timetables/:id
// @desc    Update timetable entry
// @access  Private (Admin/Teacher)
router.put('/:id', auth, authorize('admin', 'teacher'), [
  body('startTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('endTime').optional().matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  body('room').optional().trim().isLength({ min: 1 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({ message: 'Timetable entry not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && timetable.instructor.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { startTime, endTime, room, notes } = req.body;

    if (startTime) timetable.startTime = startTime;
    if (endTime) timetable.endTime = endTime;
    if (room) timetable.room = room;
    if (notes !== undefined) timetable.notes = notes;

    await timetable.save();

    const populatedTimetable = await Timetable.findById(timetable._id)
      .populate('batch', 'name code')
      .populate('course', 'title code')
      .populate('instructor', 'firstName lastName employeeId')
      .populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Timetable entry updated successfully',
      timetable: populatedTimetable
    });
  } catch (error) {
    console.error('Update timetable error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/timetables/:id
// @desc    Delete timetable entry
// @access  Private (Admin only)
router.delete('/:id', auth, authorize('admin'), async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);
    if (!timetable) {
      return res.status(404).json({ message: 'Timetable entry not found' });
    }

    timetable.isActive = false;
    await timetable.save();

    res.json({ message: 'Timetable entry deleted successfully' });
  } catch (error) {
    console.error('Delete timetable error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/timetables/calendar/:batchId
// @desc    Get timetable in calendar format for a batch
// @access  Private
router.get('/calendar/:batchId', auth, async (req, res) => {
  try {
    const { batchId } = req.params;
    const { startDate, endDate } = req.query;

    // Check permissions
    if (req.user.role === 'student') {
      const student = await User.findById(req.user._id);
      if (student.batch.toString() !== batchId) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const query = { batch: batchId, isActive: true };
    if (startDate && endDate) {
      query.startDate = { $lte: new Date(endDate) };
      query.endDate = { $gte: new Date(startDate) };
    }

    const timetables = await Timetable.find(query)
      .populate('course', 'title code')
      .populate('instructor', 'firstName lastName')
      .sort({ dayOfWeek: 1, startTime: 1 });

    // Group by day of week
    const calendarData = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: []
    };

    timetables.forEach(timetable => {
      calendarData[timetable.dayOfWeek].push({
        id: timetable._id,
        course: timetable.course,
        instructor: timetable.instructor,
        startTime: timetable.startTime,
        endTime: timetable.endTime,
        room: timetable.room,
        session: timetable.session,
        duration: timetable.duration,
        notes: timetable.notes
      });
    });

    res.json(calendarData);
  } catch (error) {
    console.error('Get calendar timetable error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/timetables/conflicts
// @desc    Check for timetable conflicts
// @access  Private (Admin/Teacher)
router.get('/conflicts', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const { batch, instructor, room, dayOfWeek, startTime, endTime } = req.query;

    if (!batch || !dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({ message: 'Missing required parameters' });
    }

    const conflictQuery = {
      batch,
      dayOfWeek,
      isActive: true,
      $or: [
        {
          startTime: { $lt: endTime },
          endTime: { $gt: startTime }
        }
      ]
    };

    if (instructor) conflictQuery.instructor = instructor;
    if (room) conflictQuery.room = room;

    const conflicts = await Timetable.find(conflictQuery)
      .populate('course', 'title code')
      .populate('instructor', 'firstName lastName')
      .populate('batch', 'name code');

    res.json({
      hasConflicts: conflicts.length > 0,
      conflicts
    });
  } catch (error) {
    console.error('Check conflicts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/timetables/teacher/:teacherId
// @desc    Get timetable for a specific teacher
// @access  Private
router.get('/teacher/:teacherId', auth, async (req, res) => {
  try {
    const { teacherId } = req.params;

    // Check permissions
    if (req.user.role === 'teacher' && req.user._id.toString() !== teacherId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const timetables = await Timetable.find({ 
      instructor: teacherId, 
      isActive: true 
    })
    .populate('batch', 'name code')
    .populate('course', 'title code')
    .sort({ dayOfWeek: 1, startTime: 1 });

    res.json(timetables);
  } catch (error) {
    console.error('Get teacher timetable error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;