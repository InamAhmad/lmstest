const mongoose = require('mongoose');

const feeSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Student is required']
  },
  batch: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Batch',
    required: [true, 'Batch is required']
  },
  course: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: [true, 'Course is required']
  },
  amount: {
    type: Number,
    required: [true, 'Fee amount is required'],
    min: [0, 'Fee amount cannot be negative']
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  paidDate: {
    type: Date
  },
  status: {
    type: String,
    enum: ['pending', 'paid', 'overdue', 'partial', 'waived'],
    default: 'pending'
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'bank_transfer', 'online', 'cheque'],
    default: 'cash'
  },
  transactionId: {
    type: String,
    trim: true
  },
  receiptNumber: {
    type: String,
    unique: true,
    sparse: true
  },
  installmentNumber: {
    type: Number,
    default: 1
  },
  totalInstallments: {
    type: Number,
    default: 1
  },
  lateFee: {
    type: Number,
    default: 0,
    min: [0, 'Late fee cannot be negative']
  },
  discount: {
    type: Number,
    default: 0,
    min: [0, 'Discount cannot be negative']
  },
  remarks: {
    type: String,
    maxlength: [200, 'Remarks cannot exceed 200 characters']
  },
  collectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  feeType: {
    type: String,
    enum: ['tuition', 'registration', 'library', 'lab', 'exam', 'other'],
    default: 'tuition'
  }
}, {
  timestamps: true
});

// Indexes
feeSchema.index({ student: 1, status: 1 });
feeSchema.index({ batch: 1, status: 1 });
feeSchema.index({ dueDate: 1 });
feeSchema.index({ paidDate: 1 });
feeSchema.index({ receiptNumber: 1 });

// Virtual for total amount including late fee
feeSchema.virtual('totalAmount').get(function() {
  return this.amount + this.lateFee - this.discount;
});

// Virtual for days overdue
feeSchema.virtual('daysOverdue').get(function() {
  if (this.status === 'paid' || this.status === 'waived') return 0;
  const today = new Date();
  const diffTime = today - this.dueDate;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Ensure virtual fields are serialized
feeSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Fee', feeSchema);