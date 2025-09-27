const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student is required']
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Course is required']
  },
  batch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Batch',
    required: [true, 'Batch is required']
  },
  certificateNumber: {
    type: String,
    unique: true,
    required: [true, 'Certificate number is required']
  },
  title: {
    type: String,
    required: [true, 'Certificate title is required'],
    trim: true
  },
  completionDate: {
    type: Date,
    required: [true, 'Completion date is required']
  },
  finalGrade: {
    type: String,
    enum: ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'],
    required: [true, 'Final grade is required']
  },
  finalGPA: {
    type: Number,
    required: [true, 'Final GPA is required'],
    min: [0, 'GPA cannot be negative'],
    max: [4, 'GPA cannot exceed 4.0']
  },
  totalMarks: {
    type: Number,
    required: [true, 'Total marks are required']
  },
  obtainedMarks: {
    type: Number,
    required: [true, 'Obtained marks are required']
  },
  percentage: {
    type: Number,
    required: [true, 'Percentage is required'],
    min: [0, 'Percentage cannot be negative'],
    max: [100, 'Percentage cannot exceed 100%']
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'issued', 'revoked'],
    default: 'pending'
  },
  issuedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  issuedAt: {
    type: Date
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  template: {
    type: String,
    default: 'default'
  },
  digitalSignature: {
    type: String
  },
  verificationCode: {
    type: String,
    unique: true
  },
  downloadUrl: {
    type: String
  },
  remarks: {
    type: String,
    maxlength: [500, 'Remarks cannot exceed 500 characters']
  }
}, {
  timestamps: true
});

// Indexes
certificateSchema.index({ student: 1, course: 1 });
certificateSchema.index({ certificateNumber: 1 });
certificateSchema.index({ verificationCode: 1 });
certificateSchema.index({ status: 1 });
certificateSchema.index({ completionDate: 1 });

// Pre-save middleware to generate certificate number and verification code
certificateSchema.pre('save', function(next) {
  if (this.isNew) {
    // Generate certificate number
    const year = new Date().getFullYear();
    const random = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
    this.certificateNumber = `CERT${year}${random}`;
    
    // Generate verification code
    this.verificationCode = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }
  next();
});

// Virtual for certificate validity
certificateSchema.virtual('isValid').get(function() {
  return this.status === 'issued' || this.status === 'approved';
});

// Virtual for days since completion
certificateSchema.virtual('daysSinceCompletion').get(function() {
  const today = new Date();
  const diffTime = today - this.completionDate;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Ensure virtual fields are serialized
certificateSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Certificate', certificateSchema);