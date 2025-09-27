const express = require('express');
const { body, validationResult } = require('express-validator');
const Announcement = require('../models/Announcement');
const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/announcements
// @desc    Get announcements
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      type, 
      priority, 
      targetAudience,
      isPinned,
      search 
    } = req.query;

    const query = { isActive: true };
    
    // Role-based filtering
    if (req.user.role === 'student') {
      query.$or = [
        { targetAudience: 'all' },
        { targetAudience: 'students' },
        { targetUsers: req.user._id },
        { targetBatch: req.user.batch },
        { targetCourse: { $in: await getStudentCourses(req.user._id) } }
      ];
    } else if (req.user.role === 'teacher') {
      query.$or = [
        { targetAudience: 'all' },
        { targetAudience: 'teachers' },
        { targetUsers: req.user._id },
        { targetCourse: { $in: await getTeacherCourses(req.user._id) } }
      ];
    }

    if (type) query.type = type;
    if (priority) query.priority = priority;
    if (targetAudience) query.targetAudience = targetAudience;
    if (isPinned !== undefined) query.isPinned = isPinned === 'true';
    if (search) {
      query.$and = [
        query,
        {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { content: { $regex: search, $options: 'i' } }
          ]
        }
      ];
    }

    const announcements = await Announcement.find(query)
      .populate('createdBy', 'firstName lastName email')
      .populate('targetBatch', 'name code')
      .populate('targetCourse', 'title code')
      .populate('targetUsers', 'firstName lastName email')
      .sort({ isPinned: -1, publishDate: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Announcement.countDocuments(query);

    res.json({
      announcements,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get announcements error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions
async function getStudentCourses(studentId) {
  const Course = require('../models/Course');
  const courses = await Course.find({
    'enrolledStudents.student': studentId,
    isActive: true
  }).select('_id');
  return courses.map(c => c._id);
}

async function getTeacherCourses(teacherId) {
  const Course = require('../models/Course');
  const courses = await Course.find({
    instructor: teacherId,
    isActive: true
  }).select('_id');
  return courses.map(c => c._id);
}

// @route   GET /api/announcements/:id
// @desc    Get announcement by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email')
      .populate('targetBatch', 'name code')
      .populate('targetCourse', 'title code')
      .populate('targetUsers', 'firstName lastName email')
      .populate('readBy.user', 'firstName lastName email');

    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    // Check if user has access to this announcement
    const hasAccess = await checkAnnouncementAccess(announcement, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Mark as read if not already read
    const alreadyRead = announcement.readBy.some(
      read => read.user._id.toString() === req.user._id.toString()
    );
    
    if (!alreadyRead) {
      announcement.readBy.push({ user: req.user._id });
      await announcement.save();
    }

    res.json(announcement);
  } catch (error) {
    console.error('Get announcement error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to check announcement access
async function checkAnnouncementAccess(announcement, user) {
  if (announcement.targetAudience === 'all') return true;
  if (announcement.targetAudience === 'students' && user.role === 'student') return true;
  if (announcement.targetAudience === 'teachers' && user.role === 'teacher') return true;
  if (announcement.targetAudience === 'admins' && user.role === 'admin') return true;
  
  if (announcement.targetUsers.some(targetUser => targetUser._id.toString() === user._id.toString())) {
    return true;
  }
  
  if (announcement.targetBatch && user.batch && 
      announcement.targetBatch._id.toString() === user.batch.toString()) {
    return true;
  }
  
  if (announcement.targetCourse) {
    const Course = require('../models/Course');
    const isEnrolled = await Course.findOne({
      _id: announcement.targetCourse._id,
      'enrolledStudents.student': user._id
    });
    if (isEnrolled) return true;
  }
  
  return false;
}

// @route   POST /api/announcements
// @desc    Create announcement
// @access  Private (Admin/Teacher)
router.post('/', auth, authorize('admin', 'teacher'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('content').trim().isLength({ min: 10 }).withMessage('Content must be at least 10 characters'),
  body('type').isIn(['general', 'course', 'batch', 'exam', 'fee', 'event']),
  body('priority').isIn(['low', 'medium', 'high', 'urgent']),
  body('targetAudience').isIn(['all', 'students', 'teachers', 'admins', 'specific_batch', 'specific_course'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      content,
      type,
      priority,
      targetAudience,
      targetBatch,
      targetCourse,
      targetUsers,
      isPinned = false,
      expiryDate,
      tags = []
    } = req.body;

    // Validate target audience specific fields
    if (targetAudience === 'specific_batch' && !targetBatch) {
      return res.status(400).json({ message: 'Target batch is required for specific batch announcements' });
    }
    if (targetAudience === 'specific_course' && !targetCourse) {
      return res.status(400).json({ message: 'Target course is required for specific course announcements' });
    }

    // Check if teacher has access to target course
    if (targetCourse && req.user.role === 'teacher') {
      const Course = require('../models/Course');
      const courseExists = await Course.findOne({ 
        _id: targetCourse, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    const announcement = new Announcement({
      title,
      content,
      type,
      priority,
      targetAudience,
      targetBatch,
      targetCourse,
      targetUsers: targetUsers || [],
      isPinned,
      expiryDate: expiryDate ? new Date(expiryDate) : undefined,
      tags,
      createdBy: req.user._id
    });

    await announcement.save();

    const populatedAnnouncement = await Announcement.findById(announcement._id)
      .populate('createdBy', 'firstName lastName email')
      .populate('targetBatch', 'name code')
      .populate('targetCourse', 'title code')
      .populate('targetUsers', 'firstName lastName email');

    res.status(201).json({
      message: 'Announcement created successfully',
      announcement: populatedAnnouncement
    });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/announcements/:id
// @desc    Update announcement
// @access  Private (Admin/Teacher - own announcements)
router.put('/:id', auth, authorize('admin', 'teacher'), [
  body('title').optional().trim().isLength({ min: 3 }),
  body('content').optional().trim().isLength({ min: 10 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && announcement.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, content, priority, isPinned, expiryDate, tags } = req.body;

    if (title) announcement.title = title;
    if (content) announcement.content = content;
    if (priority) announcement.priority = priority;
    if (isPinned !== undefined) announcement.isPinned = isPinned;
    if (expiryDate !== undefined) announcement.expiryDate = expiryDate ? new Date(expiryDate) : undefined;
    if (tags) announcement.tags = tags;

    await announcement.save();

    const populatedAnnouncement = await Announcement.findById(announcement._id)
      .populate('createdBy', 'firstName lastName email')
      .populate('targetBatch', 'name code')
      .populate('targetCourse', 'title code')
      .populate('targetUsers', 'firstName lastName email');

    res.json({
      message: 'Announcement updated successfully',
      announcement: populatedAnnouncement
    });
  } catch (error) {
    console.error('Update announcement error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/announcements/:id
// @desc    Delete announcement
// @access  Private (Admin/Teacher - own announcements)
router.delete('/:id', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && announcement.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    announcement.isActive = false;
    await announcement.save();

    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/announcements/:id/pin
// @desc    Pin/unpin announcement
// @access  Private (Admin only)
router.put('/:id/pin', auth, authorize('admin'), async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }

    announcement.isPinned = !announcement.isPinned;
    await announcement.save();

    res.json({
      message: `Announcement ${announcement.isPinned ? 'pinned' : 'unpinned'} successfully`,
      isPinned: announcement.isPinned
    });
  } catch (error) {
    console.error('Pin announcement error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/announcements/stats/overview
// @desc    Get announcement statistics
// @access  Private (Admin)
router.get('/stats/overview', auth, authorize('admin'), async (req, res) => {
  try {
    const totalAnnouncements = await Announcement.countDocuments();
    const activeAnnouncements = await Announcement.countDocuments({ isActive: true });
    const pinnedAnnouncements = await Announcement.countDocuments({ isPinned: true, isActive: true });
    
    const announcementsByType = await Announcement.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const announcementsByPriority = await Announcement.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    // Recent announcements (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentAnnouncements = await Announcement.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
      isActive: true
    });

    res.json({
      totalAnnouncements,
      activeAnnouncements,
      pinnedAnnouncements,
      recentAnnouncements,
      announcementsByType,
      announcementsByPriority
    });
  } catch (error) {
    console.error('Get announcement stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;