const mongoose = require('mongoose');

const gradeSchema = new mongoose.Schema({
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
  assignment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment'
  },
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam'
  },
  marksObtained: {
    type: Number,
    required: [true, 'Marks obtained are required'],
    min: [0, 'Marks cannot be negative']
  },
  maxMarks: {
    type: Number,
    required: [true, 'Maximum marks are required'],
    min: [1, 'Maximum marks must be at least 1']
  },
  percentage: {
    type: Number,
    min: [0, 'Percentage cannot be negative'],
    max: [100, 'Percentage cannot exceed 100%']
  },
  grade: {
    type: String,
    enum: ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'],
    required: [true, 'Grade is required']
  },
  gpa: {
    type: Number,
    min: [0, 'GPA cannot be negative'],
    max: [4, 'GPA cannot exceed 4.0']
  },
  semester: {
    type: String,
    required: [true, 'Semester is required']
  },
  academicYear: {
    type: String,
    required: [true, 'Academic year is required']
  },
  gradedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Graded by is required']
  },
  gradedAt: {
    type: Date,
    default: Date.now
  },
  feedback: {
    type: String,
    maxlength: [500, 'Feedback cannot exceed 500 characters']
  },
  isPassed: {
    type: Boolean,
    default: function() {
      return this.percentage >= 50;
    }
  },
  remarks: {
    type: String,
    maxlength: [200, 'Remarks cannot exceed 200 characters']
  }
}, {
  timestamps: true
});

// Indexes
gradeSchema.index({ student: 1, course: 1 });
gradeSchema.index({ batch: 1, semester: 1 });
gradeSchema.index({ academicYear: 1 });
gradeSchema.index({ gradedBy: 1 });

// Pre-save middleware to calculate percentage and GPA
gradeSchema.pre('save', function(next) {
  if (this.marksObtained && this.maxMarks) {
    this.percentage = Math.round((this.marksObtained / this.maxMarks) * 100 * 100) / 100;
    
    // Calculate GPA based on percentage
    if (this.percentage >= 97) this.gpa = 4.0;
    else if (this.percentage >= 93) this.gpa = 3.7;
    else if (this.percentage >= 90) this.gpa = 3.3;
    else if (this.percentage >= 87) this.gpa = 3.0;
    else if (this.percentage >= 83) this.gpa = 2.7;
    else if (this.percentage >= 80) this.gpa = 2.3;
    else if (this.percentage >= 77) this.gpa = 2.0;
    else if (this.percentage >= 73) this.gpa = 1.7;
    else if (this.percentage >= 70) this.gpa = 1.3;
    else if (this.percentage >= 67) this.gpa = 1.0;
    else if (this.percentage >= 65) this.gpa = 0.7;
    else this.gpa = 0.0;
    
    // Determine grade
    if (this.percentage >= 97) this.grade = 'A+';
    else if (this.percentage >= 93) this.grade = 'A';
    else if (this.percentage >= 90) this.grade = 'A-';
    else if (this.percentage >= 87) this.grade = 'B+';
    else if (this.percentage >= 83) this.grade = 'B';
    else if (this.percentage >= 80) this.grade = 'B-';
    else if (this.percentage >= 77) this.grade = 'C+';
    else if (this.percentage >= 73) this.grade = 'C';
    else if (this.percentage >= 70) this.grade = 'C-';
    else if (this.percentage >= 67) this.grade = 'D+';
    else if (this.percentage >= 65) this.grade = 'D';
    else this.grade = 'F';
    
    this.isPassed = this.percentage >= 50;
  }
  next();
});

module.exports = mongoose.model('Grade', gradeSchema);