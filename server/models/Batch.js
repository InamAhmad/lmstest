const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Batch name is required'],
    trim: true
  },
  code: {
    type: String,
    required: [true, 'Batch code is required'],
    unique: true,
    uppercase: true,
    trim: true
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  startDate: {
    type: Date,
    required: [true, 'Start date is required']
  },
  endDate: {
    type: Date,
    required: [true, 'End date is required']
  },
  maxStudents: {
    type: Number,
    default: 30,
    min: [1, 'Maximum students must be at least 1']
  },
  enrolledStudents: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  courses: [{
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course'
    },
    instructor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    startDate: Date,
    endDate: Date
  }],
  feeStructure: {
    baseFee: {
      type: Number,
      required: [true, 'Base fee is required'],
      min: [0, 'Base fee cannot be negative']
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%']
    },
    installmentPlan: {
      enabled: {
        type: Boolean,
        default: false
      },
      numberOfInstallments: {
        type: Number,
        default: 1,
        min: [1, 'Number of installments must be at least 1']
      },
      installmentAmount: Number
    }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

// Indexes
batchSchema.index({ code: 1 });
batchSchema.index({ isActive: 1 });
batchSchema.index({ startDate: 1, endDate: 1 });

// Virtual for enrollment count
batchSchema.virtual('enrollmentCount').get(function() {
  return this.enrolledStudents.length;
});

// Virtual for calculated fee after discount
batchSchema.virtual('finalFee').get(function() {
  const discountAmount = (this.feeStructure.baseFee * this.feeStructure.discount) / 100;
  return this.feeStructure.baseFee - discountAmount;
});

// Ensure virtual fields are serialized
batchSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Batch', batchSchema);