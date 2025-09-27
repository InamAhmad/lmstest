const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Resource title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  type: {
    type: String,
    enum: ['document', 'video', 'audio', 'image', 'link', 'ebook', 'presentation'],
    required: [true, 'Resource type is required']
  },
  category: {
    type: String,
    enum: ['lecture', 'assignment', 'reference', 'tutorial', 'exam', 'other'],
    default: 'reference'
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course'
  },
  batch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Batch'
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Uploaded by is required']
  },
  file: {
    filename: String,
    originalName: String,
    path: String,
    size: Number,
    mimeType: String
  },
  url: {
    type: String,
    trim: true
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  accessLevel: {
    type: String,
    enum: ['public', 'course', 'batch', 'private'],
    default: 'private'
  },
  tags: [String],
  downloadCount: {
    type: Number,
    default: 0
  },
  viewCount: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  version: {
    type: String,
    default: '1.0'
  },
  previousVersions: [{
    filename: String,
    originalName: String,
    path: String,
    size: Number,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Indexes
resourceSchema.index({ type: 1, category: 1 });
resourceSchema.index({ course: 1, batch: 1 });
resourceSchema.index({ uploadedBy: 1 });
resourceSchema.index({ isActive: 1, isPublic: 1 });
resourceSchema.index({ tags: 1 });

// Virtual for file size in MB
resourceSchema.virtual('fileSizeMB').get(function() {
  if (!this.file || !this.file.size) return 0;
  return Math.round((this.file.size / (1024 * 1024)) * 100) / 100;
});

// Virtual for download URL
resourceSchema.virtual('downloadUrl').get(function() {
  if (this.file && this.file.path) {
    return `/api/resources/download/${this._id}`;
  }
  return this.url;
});

// Ensure virtual fields are serialized
resourceSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Resource', resourceSchema);