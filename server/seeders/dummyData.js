const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('../models/User');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const Attendance = require('../models/Attendance');
const Fee = require('../models/Fee');
const Timetable = require('../models/Timetable');
const Assignment = require('../models/Assignment');
const Grade = require('../models/Grade');
const Announcement = require('../models/Announcement');
const Resource = require('../models/Resource');
const Certificate = require('../models/Certificate');

const connectDB = require('../config/database');

const seedDummyData = async () => {
  try {
    await connectDB();
    
    console.log('🗑️  Clearing existing data...');
    await User.deleteMany({});
    await Course.deleteMany({});
    await Batch.deleteMany({});
    await Attendance.deleteMany({});
    await Fee.deleteMany({});
    await Timetable.deleteMany({});
    await Assignment.deleteMany({});
    await Grade.deleteMany({});
    await Announcement.deleteMany({});
    await Resource.deleteMany({});
    await Certificate.deleteMany({});

    console.log('👥 Creating users...');
    
    // Create Admin
    const admin = new User({
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
      phone: '+1234567890',
      isActive: true
    });
    await admin.save();

    // Create Teachers
    const teachers = [
      {
        firstName: 'John',
        lastName: 'Smith',
        email: 'teacher@example.com',
        password: 'password123',
        role: 'teacher',
        phone: '+1234567891',
        department: 'Computer Science',
        qualification: 'M.Sc Computer Science',
        experience: 5,
        salary: 75000,
        hireDate: new Date('2020-01-15')
      },
      {
        firstName: 'Sarah',
        lastName: 'Johnson',
        email: 'sarah.johnson@example.com',
        password: 'password123',
        role: 'teacher',
        phone: '+1234567892',
        department: 'Mathematics',
        qualification: 'Ph.D Mathematics',
        experience: 8,
        salary: 85000,
        hireDate: new Date('2019-03-10')
      },
      {
        firstName: 'Michael',
        lastName: 'Brown',
        email: 'michael.brown@example.com',
        password: 'password123',
        role: 'teacher',
        phone: '+1234567893',
        department: 'Physics',
        qualification: 'M.Sc Physics',
        experience: 3,
        salary: 70000,
        hireDate: new Date('2021-08-20')
      }
    ];

    const createdTeachers = [];
    for (const teacherData of teachers) {
      const teacher = new User(teacherData);
      teacher.employeeId = teacher.generateEmployeeId();
      await teacher.save();
      createdTeachers.push(teacher);
    }

    // Create Students
    const students = [
      {
        firstName: 'Alice',
        lastName: 'Williams',
        email: 'student@example.com',
        password: 'password123',
        role: 'student',
        phone: '+1234567894',
        dateOfBirth: new Date('2000-05-15'),
        enrollmentDate: new Date('2023-09-01')
      },
      {
        firstName: 'Bob',
        lastName: 'Davis',
        email: 'bob.davis@example.com',
        password: 'password123',
        role: 'student',
        phone: '+1234567895',
        dateOfBirth: new Date('2001-03-22'),
        enrollmentDate: new Date('2023-09-01')
      },
      {
        firstName: 'Carol',
        lastName: 'Miller',
        email: 'carol.miller@example.com',
        password: 'password123',
        role: 'student',
        phone: '+1234567896',
        dateOfBirth: new Date('2000-11-08'),
        enrollmentDate: new Date('2023-09-01')
      },
      {
        firstName: 'David',
        lastName: 'Wilson',
        email: 'david.wilson@example.com',
        password: 'password123',
        role: 'student',
        phone: '+1234567897',
        dateOfBirth: new Date('2001-07-14'),
        enrollmentDate: new Date('2023-09-01')
      },
      {
        firstName: 'Emma',
        lastName: 'Moore',
        email: 'emma.moore@example.com',
        password: 'password123',
        role: 'student',
        phone: '+1234567898',
        dateOfBirth: new Date('2000-12-03'),
        enrollmentDate: new Date('2023-09-01')
      }
    ];

    const createdStudents = [];
    for (const studentData of students) {
      const student = new User(studentData);
      student.studentId = student.generateStudentId();
      await student.save();
      createdStudents.push(student);
    }

    console.log('📚 Creating courses...');
    
    const courses = [
      {
        title: 'Introduction to Programming',
        description: 'Learn the fundamentals of programming with Python',
        code: 'CS101',
        category: 'Programming',
        level: 'Beginner',
        duration: 12,
        credits: 3,
        fee: 500,
        instructor: createdTeachers[0]._id,
        startDate: new Date('2023-09-01'),
        endDate: new Date('2023-12-15'),
        maxStudents: 30,
        learningOutcomes: [
          'Understand basic programming concepts',
          'Write simple Python programs',
          'Debug and test code effectively'
        ],
        syllabus: [
          { week: 1, topic: 'Introduction to Programming', description: 'Basic concepts and Python setup' },
          { week: 2, topic: 'Variables and Data Types', description: 'Understanding different data types' },
          { week: 3, topic: 'Control Structures', description: 'If statements and loops' }
        ]
      },
      {
        title: 'Advanced Mathematics',
        description: 'Advanced mathematical concepts and applications',
        code: 'MATH201',
        category: 'Mathematics',
        level: 'Advanced',
        duration: 16,
        credits: 4,
        fee: 600,
        instructor: createdTeachers[1]._id,
        startDate: new Date('2023-09-01'),
        endDate: new Date('2024-01-15'),
        maxStudents: 25,
        learningOutcomes: [
          'Master advanced calculus concepts',
          'Apply mathematical principles to real problems',
          'Develop analytical thinking skills'
        ]
      },
      {
        title: 'Physics Fundamentals',
        description: 'Basic principles of physics and their applications',
        code: 'PHYS101',
        category: 'Science',
        level: 'Beginner',
        duration: 14,
        credits: 3,
        fee: 550,
        instructor: createdTeachers[2]._id,
        startDate: new Date('2023-09-01'),
        endDate: new Date('2023-12-20'),
        maxStudents: 35,
        learningOutcomes: [
          'Understand fundamental physics laws',
          'Solve physics problems systematically',
          'Apply physics concepts to real-world situations'
        ]
      }
    ];

    const createdCourses = [];
    for (const courseData of courses) {
      const course = new Course(courseData);
      await course.save();
      createdCourses.push(course);
    }

    console.log('🎓 Creating batches...');
    
    const batch = new Batch({
      name: 'Fall 2023 - Computer Science',
      code: 'CS2023F',
      description: 'Fall 2023 batch for Computer Science students',
      startDate: new Date('2023-09-01'),
      endDate: new Date('2024-05-30'),
      maxStudents: 30,
      enrolledStudents: createdStudents.map(s => s._id),
      courses: [
        {
          course: createdCourses[0]._id,
          instructor: createdTeachers[0]._id,
          startDate: new Date('2023-09-01'),
          endDate: new Date('2023-12-15')
        },
        {
          course: createdCourses[1]._id,
          instructor: createdTeachers[1]._id,
          startDate: new Date('2023-09-01'),
          endDate: new Date('2024-01-15')
        }
      ],
      feeStructure: {
        baseFee: 2000,
        discount: 10,
        installmentPlan: {
          enabled: true,
          numberOfInstallments: 4,
          installmentAmount: 450
        }
      },
      createdBy: admin._id
    });

    await batch.save();

    // Update students with batch
    for (const student of createdStudents) {
      student.batch = batch._id;
      await student.save();
    }

    console.log('📅 Creating timetables...');
    
    const timetables = [
      {
        batch: batch._id,
        course: createdCourses[0]._id,
        instructor: createdTeachers[0]._id,
        dayOfWeek: 'Monday',
        startTime: '09:00',
        endTime: '10:30',
        room: 'CS-101',
        session: 'morning',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2023-12-15'),
        createdBy: admin._id
      },
      {
        batch: batch._id,
        course: createdCourses[0]._id,
        instructor: createdTeachers[0]._id,
        dayOfWeek: 'Wednesday',
        startTime: '09:00',
        endTime: '10:30',
        room: 'CS-101',
        session: 'morning',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2023-12-15'),
        createdBy: admin._id
      },
      {
        batch: batch._id,
        course: createdCourses[1]._id,
        instructor: createdTeachers[1]._id,
        dayOfWeek: 'Tuesday',
        startTime: '11:00',
        endTime: '12:30',
        room: 'MATH-201',
        session: 'morning',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2024-01-15'),
        createdBy: admin._id
      },
      {
        batch: batch._id,
        course: createdCourses[1]._id,
        instructor: createdTeachers[1]._id,
        dayOfWeek: 'Thursday',
        startTime: '11:00',
        endTime: '12:30',
        room: 'MATH-201',
        session: 'morning',
        startDate: new Date('2023-09-01'),
        endDate: new Date('2024-01-15'),
        createdBy: admin._id
      }
    ];

    for (const timetableData of timetables) {
      const timetable = new Timetable(timetableData);
      await timetable.save();
    }

    console.log('📝 Creating assignments...');
    
    const assignments = [
      {
        title: 'Python Basics Assignment',
        description: 'Complete the following Python programming exercises',
        course: createdCourses[0]._id,
        batch: batch._id,
        instructor: createdTeachers[0]._id,
        dueDate: new Date('2023-10-15'),
        maxMarks: 100,
        weightage: 20,
        type: 'assignment',
        instructions: 'Submit your Python code with proper comments',
        createdBy: createdTeachers[0]._id
      },
      {
        title: 'Calculus Problem Set',
        description: 'Solve the given calculus problems',
        course: createdCourses[1]._id,
        batch: batch._id,
        instructor: createdTeachers[1]._id,
        dueDate: new Date('2023-10-20'),
        maxMarks: 100,
        weightage: 25,
        type: 'assignment',
        instructions: 'Show all your work and provide clear solutions',
        createdBy: createdTeachers[1]._id
      }
    ];

    const createdAssignments = [];
    for (const assignmentData of assignments) {
      const assignment = new Assignment(assignmentData);
      await assignment.save();
      createdAssignments.push(assignment);
    }

    console.log('💰 Creating fees...');
    
    for (const student of createdStudents) {
      const fee = new Fee({
        student: student._id,
        batch: batch._id,
        course: createdCourses[0]._id,
        amount: 500,
        dueDate: new Date('2023-10-01'),
        status: Math.random() > 0.5 ? 'paid' : 'pending',
        paymentMethod: 'online',
        feeType: 'tuition',
        installmentNumber: 1,
        totalInstallments: 4
      });
      
      if (fee.status === 'paid') {
        fee.paidDate = new Date('2023-09-15');
        fee.receiptNumber = `RCP${Date.now()}${Math.floor(Math.random() * 1000)}`;
        fee.collectedBy = admin._id;
      }
      
      await fee.save();
    }

    console.log('📊 Creating attendance records...');
    
    const attendanceDates = [];
    const startDate = new Date('2023-09-01');
    for (let i = 0; i < 30; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);
      if (date.getDay() !== 0 && date.getDay() !== 6) { // Skip weekends
        attendanceDates.push(date);
      }
    }

    for (const date of attendanceDates) {
      for (const student of createdStudents) {
        const statuses = ['present', 'absent', 'late'];
        const randomStatus = statuses[Math.floor(Math.random() * statuses.length)];
        
        const attendance = new Attendance({
          student: student._id,
          course: createdCourses[0]._id,
          batch: batch._id,
          date: date,
          status: randomStatus,
          markedBy: createdTeachers[0]._id,
          session: 'morning',
          isLate: randomStatus === 'late',
          lateMinutes: randomStatus === 'late' ? Math.floor(Math.random() * 30) + 1 : 0
        });
        
        await attendance.save();
      }
    }

    console.log('📢 Creating announcements...');
    
    const announcements = [
      {
        title: 'Welcome to Fall 2023 Semester',
        content: 'Welcome all students to the Fall 2023 semester. Classes will begin on September 1st.',
        type: 'general',
        priority: 'high',
        targetAudience: 'all',
        createdBy: admin._id,
        isPinned: true
      },
      {
        title: 'Python Assignment Due Date',
        content: 'Reminder: Python Basics Assignment is due on October 15th. Please submit on time.',
        type: 'course',
        priority: 'medium',
        targetAudience: 'specific_course',
        targetCourse: createdCourses[0]._id,
        createdBy: createdTeachers[0]._id
      },
      {
        title: 'Fee Payment Reminder',
        content: 'Please ensure your tuition fees are paid by the due date to avoid late fees.',
        type: 'fee',
        priority: 'high',
        targetAudience: 'students',
        createdBy: admin._id
      }
    ];

    for (const announcementData of announcements) {
      const announcement = new Announcement(announcementData);
      await announcement.save();
    }

    console.log('📚 Creating resources...');
    
    const resources = [
      {
        title: 'Python Programming Guide',
        description: 'Comprehensive guide to Python programming',
        type: 'document',
        category: 'reference',
        course: createdCourses[0]._id,
        batch: batch._id,
        uploadedBy: createdTeachers[0]._id,
        file: {
          filename: 'python_guide.pdf',
          originalName: 'Python Programming Guide.pdf',
          path: '/uploads/python_guide.pdf',
          size: 2048000,
          mimeType: 'application/pdf'
        },
        accessLevel: 'course',
        tags: ['python', 'programming', 'guide']
      },
      {
        title: 'Calculus Formulas Sheet',
        description: 'Important calculus formulas and equations',
        type: 'document',
        category: 'reference',
        course: createdCourses[1]._id,
        batch: batch._id,
        uploadedBy: createdTeachers[1]._id,
        file: {
          filename: 'calculus_formulas.pdf',
          originalName: 'Calculus Formulas.pdf',
          path: '/uploads/calculus_formulas.pdf',
          size: 1024000,
          mimeType: 'application/pdf'
        },
        accessLevel: 'course',
        tags: ['calculus', 'formulas', 'mathematics']
      }
    ];

    for (const resourceData of resources) {
      const resource = new Resource(resourceData);
      await resource.save();
    }

    console.log('🎓 Creating grades...');
    
    for (const student of createdStudents) {
      const grade = new Grade({
        student: student._id,
        course: createdCourses[0]._id,
        batch: batch._id,
        assignment: createdAssignments[0]._id,
        marksObtained: Math.floor(Math.random() * 40) + 60, // 60-100
        maxMarks: 100,
        semester: 'Fall 2023',
        academicYear: '2023-2024',
        gradedBy: createdTeachers[0]._id,
        feedback: 'Good work! Keep practicing Python programming.'
      });
      
      await grade.save();
    }

    console.log('✅ Dummy data created successfully!');
    console.log('\n📋 Login Credentials:');
    console.log('Admin: admin@example.com / password123');
    console.log('Teacher: teacher@example.com / password123');
    console.log('Student: student@example.com / password123');
    console.log('\n🎯 Additional test accounts:');
    console.log('Teacher: sarah.johnson@example.com / password123');
    console.log('Student: bob.davis@example.com / password123');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding data:', error);
    process.exit(1);
  }
};

// Run seeder if called directly
if (require.main === module) {
  seedDummyData();
}

module.exports = seedDummyData;