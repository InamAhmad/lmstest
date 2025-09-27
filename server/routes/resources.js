const express = require('express');
const { body, validationResult } = require('express-validator');
const Resource = require('../models/Resource');
const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { auth, authorize } = require('../middleware/auth');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// @route   GET /api/resources
// @desc    Get resources
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      type, 
      category, 
      course, 
      batch,
      search,
      isPublic 
    } = req.query;

    const query = { isActive: true };
    
    // Role-based filtering
    if (req.user.role === 'student') {
      query.$or = [
        { isPublic: true },
        { accessLevel: 'public' },
        { accessLevel: 'course', course: { $in: await getStudentCourses(req.user._id) } },
        { accessLevel: 'batch', batch: req.user.batch },
        { uploadedBy: req.user._id }
      ];
    } else if (req.user.role === 'teacher') {
      query.$or = [
        { isPublic: true },
        { accessLevel: 'public' },
        { accessLevel: 'course', course: { $in: await getTeacherCourses(req.user._id) } },
        { uploadedBy: req.user._id }
      ];
    }

    if (type) query.type = type;
    if (category) query.category = category;
    if (course) query.course = course;
    if (batch) query.batch = batch;
    if (isPublic !== undefined) query.isPublic = isPublic === 'true';
    if (search) {
      query.$and = [
        query,
        {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } },
            { tags: { $in: [new RegExp(search, 'i')] } }
          ]
        }
      ];
    }

    const resources = await Resource.find(query)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'firstName lastName email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Resource.countDocuments(query);

    res.json({
      resources,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Get resources error:', error);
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

// @route   GET /api/resources/:id
// @desc    Get resource by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'firstName lastName email');

    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Check access permissions
    const hasAccess = await checkResourceAccess(resource, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Increment view count
    resource.viewCount += 1;
    await resource.save();

    res.json(resource);
  } catch (error) {
    console.error('Get resource error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to check resource access
async function checkResourceAccess(resource, user) {
  if (resource.isPublic || resource.accessLevel === 'public') return true;
  if (resource.uploadedBy._id.toString() === user._id.toString()) return true;
  
  if (resource.accessLevel === 'course' && resource.course) {
    const Course = require('../models/Course');
    const isEnrolled = await Course.findOne({
      _id: resource.course._id,
      'enrolledStudents.student': user._id
    });
    if (isEnrolled) return true;
  }
  
  if (resource.accessLevel === 'batch' && resource.batch && user.batch && 
      resource.batch._id.toString() === user.batch.toString()) {
    return true;
  }
  
  return false;
}

// @route   POST /api/resources
// @desc    Upload resource
// @access  Private (Teacher/Admin)
router.post('/', auth, authorize('teacher', 'admin'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('type').isIn(['document', 'video', 'audio', 'image', 'link', 'ebook', 'presentation']),
  body('category').isIn(['lecture', 'assignment', 'reference', 'tutorial', 'exam', 'other']),
  body('accessLevel').isIn(['public', 'course', 'batch', 'private'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      type,
      category,
      course,
      batch,
      accessLevel,
      isPublic = false,
      tags = [],
      url
    } = req.body;

    // Validate access level specific fields
    if (accessLevel === 'course' && !course) {
      return res.status(400).json({ message: 'Course is required for course-level access' });
    }
    if (accessLevel === 'batch' && !batch) {
      return res.status(400).json({ message: 'Batch is required for batch-level access' });
    }

    // Check if teacher has access to target course
    if (course && req.user.role === 'teacher') {
      const Course = require('../models/Course');
      const courseExists = await Course.findOne({ 
        _id: course, 
        instructor: req.user._id 
      });
      if (!courseExists) {
        return res.status(403).json({ message: 'Access denied to this course' });
      }
    }

    const resource = new Resource({
      title,
      description,
      type,
      category,
      course,
      batch,
      uploadedBy: req.user._id,
      accessLevel,
      isPublic,
      tags,
      url: type === 'link' ? url : undefined
    });

    await resource.save();

    const populatedResource = await Resource.findById(resource._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'firstName lastName email');

    res.status(201).json({
      message: 'Resource uploaded successfully',
      resource: populatedResource
    });
  } catch (error) {
    console.error('Upload resource error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/resources/:id
// @desc    Update resource
// @access  Private (Teacher/Admin - own resources)
router.put('/:id', auth, authorize('teacher', 'admin'), [
  body('title').optional().trim().isLength({ min: 3 }),
  body('description').optional().trim(),
  body('accessLevel').optional().isIn(['public', 'course', 'batch', 'private'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && resource.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, accessLevel, isPublic, tags } = req.body;

    if (title) resource.title = title;
    if (description !== undefined) resource.description = description;
    if (accessLevel) resource.accessLevel = accessLevel;
    if (isPublic !== undefined) resource.isPublic = isPublic;
    if (tags) resource.tags = tags;

    await resource.save();

    const populatedResource = await Resource.findById(resource._id)
      .populate('course', 'title code')
      .populate('batch', 'name code')
      .populate('uploadedBy', 'firstName lastName email');

    res.json({
      message: 'Resource updated successfully',
      resource: populatedResource
    });
  } catch (error) {
    console.error('Update resource error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/resources/download/:id
// @desc    Download resource file
// @access  Private
router.get('/download/:id', auth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Check access permissions
    const hasAccess = await checkResourceAccess(resource, req.user);
    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (resource.type === 'link') {
      return res.json({ url: resource.url });
    }

    if (!resource.file || !resource.file.path) {
      return res.status(404).json({ message: 'File not found' });
    }

    // Increment download count
    resource.downloadCount += 1;
    await resource.save();

    const filePath = path.join(__dirname, '..', '..', resource.file.path);
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File not found on server' });
    }

    res.download(filePath, resource.file.originalName);
  } catch (error) {
    console.error('Download resource error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/resources/:id
// @desc    Delete resource
// @access  Private (Admin/Teacher - own resources)
router.delete('/:id', auth, authorize('admin', 'teacher'), async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: 'Resource not found' });
    }

    // Check permissions
    if (req.user.role === 'teacher' && resource.uploadedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Delete file if exists
    if (resource.file && resource.file.path) {
      const filePath = path.join(__dirname, '..', '..', resource.file.path);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    resource.isActive = false;
    await resource.save();

    res.json({ message: 'Resource deleted successfully' });
  } catch (error) {
    console.error('Delete resource error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/resources/stats/overview
// @desc    Get resource statistics
// @access  Private (Admin)
router.get('/stats/overview', auth, authorize('admin'), async (req, res) => {
  try {
    const totalResources = await Resource.countDocuments();
    const activeResources = await Resource.countDocuments({ isActive: true });
    const publicResources = await Resource.countDocuments({ isPublic: true, isActive: true });
    
    const resourcesByType = await Resource.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const resourcesByCategory = await Resource.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const totalDownloads = await Resource.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, total: { $sum: '$downloadCount' } } }
    ]);

    const totalViews = await Resource.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, total: { $sum: '$viewCount' } } }
    ]);

    // Recent uploads (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const recentUploads = await Resource.countDocuments({
      createdAt: { $gte: thirtyDaysAgo },
      isActive: true
    });

    res.json({
      totalResources,
      activeResources,
      publicResources,
      totalDownloads: totalDownloads[0]?.total || 0,
      totalViews: totalViews[0]?.total || 0,
      recentUploads,
      resourcesByType,
      resourcesByCategory
    });
  } catch (error) {
    console.error('Get resource stats error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/resources/course/:courseId
// @desc    Get resources for a specific course
// @access  Private
router.get('/course/:courseId', auth, async (req, res) => {
  try {
    const { courseId } = req.params;

    // Check if user has access to this course
    if (req.user.role === 'student') {
      const Course = require('../models/Course');
      const isEnrolled = await Course.findOne({
        _id: courseId,
        'enrolledStudents.student': req.user._id
      });
      if (!isEnrolled) {
        return res.status(403).json({ message: 'Access denied' });
      }
    } else if (req.user.role === 'teacher') {
      const Course = require('../models/Course');
      const isInstructor = await Course.findOne({
        _id: courseId,
        instructor: req.user._id
      });
      if (!isInstructor) {
        return res.status(403).json({ message: 'Access denied' });
      }
    }

    const resources = await Resource.find({
      course: courseId,
      isActive: true,
      $or: [
        { isPublic: true },
        { accessLevel: 'public' },
        { accessLevel: 'course' },
        { uploadedBy: req.user._id }
      ]
    })
    .populate('uploadedBy', 'firstName lastName')
    .sort({ createdAt: -1 });

    res.json(resources);
  } catch (error) {
    console.error('Get course resources error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;