# Learning Management System (LMS)

A comprehensive, modern Learning Management System built with React frontend and Node.js/Express.js backend, featuring role-based access control, mobile-first responsive design, and a beautiful user interface.

## 🚀 Features

### Core Functionality
- **Role-based Authentication** (Admin, Teacher, Student)
- **Course Management** - Create, edit, and manage courses
- **Student Management** - Enroll students, track progress
- **Attendance Tracking** - Mark and monitor attendance
- **Fee Management** - Handle payments and fee collection
- **Timetable Management** - Schedule classes and view calendars
- **Assignment System** - Create, submit, and grade assignments
- **Grade Tracking** - Record and monitor academic performance
- **Announcements** - Communicate with students and staff
- **Resource Library** - Share and manage learning materials
- **Certificate Generation** - Issue completion certificates
- **Reports & Analytics** - Comprehensive reporting system

### Technical Features
- **Modern UI/UX** - Beautiful, responsive design with TailwindCSS
- **Mobile-First** - Optimized for mobile devices with native app feel
- **Real-time Updates** - Live data updates and notifications
- **Secure Authentication** - JWT-based authentication with role-based access
- **RESTful API** - Well-structured backend API
- **Database Integration** - MongoDB with Mongoose ODM
- **File Upload** - Support for document and media uploads
- **Search & Filter** - Advanced search and filtering capabilities

## 🛠️ Tech Stack

### Frontend
- **React 18** - Modern React with hooks
- **TailwindCSS** - Utility-first CSS framework
- **Material UI** - React component library
- **React Router** - Client-side routing
- **React Query** - Data fetching and caching
- **Framer Motion** - Smooth animations
- **React Hook Form** - Form handling
- **Axios** - HTTP client
- **React Hot Toast** - Notifications

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling
- **JWT** - JSON Web Tokens for authentication
- **Bcrypt** - Password hashing
- **Multer** - File upload handling
- **Express Validator** - Input validation
- **Helmet** - Security middleware
- **CORS** - Cross-origin resource sharing

## 📦 Installation

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Backend Setup

1. Navigate to the server directory:
```bash
cd server
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the server directory:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000

# MongoDB
MONGODB_URI=mongodb://localhost:27017/lms_system

# JWT
JWT_SECRET=your_super_secret_jwt_key_here_change_in_production
JWT_EXPIRE=7d

# Email (for notifications)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# File Upload
MAX_FILE_SIZE=10485760
UPLOAD_PATH=./uploads
```

4. Start the server:
```bash
npm run dev
```

### Frontend Setup

1. Navigate to the client directory:
```bash
cd client
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

### Database Setup

1. Make sure MongoDB is running on your system
2. The application will automatically create the database and collections
3. To seed with dummy data, run:
```bash
cd server
node seeders/dummyData.js
```

## 🔐 Demo Accounts

The system comes with pre-configured demo accounts:

### Admin Account
- **Email:** admin@example.com
- **Password:** password123
- **Access:** Full system access

### Teacher Account
- **Email:** teacher@example.com
- **Password:** password123
- **Access:** Course management, student tracking, grading

### Student Account
- **Email:** student@example.com
- **Password:** password123
- **Access:** Course enrollment, assignment submission, grade viewing

## 📱 Mobile-First Design

The application is designed with a mobile-first approach:

- **Responsive Layout** - Adapts to all screen sizes
- **Touch-Friendly** - Optimized for touch interactions
- **Bottom Navigation** - Mobile-style navigation on small screens
- **Sidebar Navigation** - Desktop-style navigation on larger screens
- **Native App Feel** - Smooth animations and transitions

## 🎨 UI/UX Features

- **Modern Design** - Clean, minimal interface
- **Gradient Backgrounds** - Beautiful color schemes
- **Smooth Animations** - Framer Motion animations
- **Glass Effects** - Modern glassmorphism design
- **Dark/Light Mode** - Theme switching capability
- **Loading States** - Proper loading indicators
- **Error Handling** - User-friendly error messages
- **Toast Notifications** - Non-intrusive notifications

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Users
- `GET /api/users` - Get all users
- `GET /api/users/:id` - Get user by ID
- `PUT /api/users/:id` - Update user
- `DELETE /api/users/:id` - Delete user

### Courses
- `GET /api/courses` - Get all courses
- `GET /api/courses/:id` - Get course by ID
- `POST /api/courses` - Create course
- `PUT /api/courses/:id` - Update course
- `DELETE /api/courses/:id` - Delete course

### Students
- `GET /api/students` - Get all students
- `GET /api/students/:id` - Get student by ID
- `POST /api/students` - Create student
- `PUT /api/students/:id` - Update student

### Attendance
- `GET /api/attendance` - Get attendance records
- `POST /api/attendance` - Mark attendance
- `POST /api/attendance/bulk` - Bulk attendance marking
- `PUT /api/attendance/:id` - Update attendance

### Fees
- `GET /api/fees` - Get fee records
- `POST /api/fees` - Create fee record
- `PUT /api/fees/:id/pay` - Mark fee as paid
- `GET /api/fees/student/:id` - Get student fees

### Timetables
- `GET /api/timetables` - Get timetables
- `POST /api/timetables` - Create timetable
- `GET /api/timetables/calendar/:batchId` - Get calendar view

### Assignments
- `GET /api/assignments` - Get assignments
- `POST /api/assignments` - Create assignment
- `POST /api/assignments/:id/submit` - Submit assignment
- `PUT /api/assignments/:id/grade/:submissionId` - Grade assignment

### Grades
- `GET /api/grades` - Get grades
- `POST /api/grades` - Create grade
- `GET /api/grades/student/:id` - Get student grades

### Announcements
- `GET /api/announcements` - Get announcements
- `POST /api/announcements` - Create announcement
- `PUT /api/announcements/:id` - Update announcement

### Resources
- `GET /api/resources` - Get resources
- `POST /api/resources` - Upload resource
- `GET /api/resources/download/:id` - Download resource

### Certificates
- `GET /api/certificates` - Get certificates
- `POST /api/certificates` - Create certificate
- `GET /api/certificates/verify/:code` - Verify certificate

### Reports
- `GET /api/reports/dashboard` - Get dashboard data
- `GET /api/reports/attendance` - Get attendance reports
- `GET /api/reports/financial` - Get financial reports
- `GET /api/reports/academic` - Get academic reports

## 🚀 Deployment

### Backend Deployment
1. Set up a MongoDB Atlas cluster or use a cloud MongoDB service
2. Update the `MONGODB_URI` in your environment variables
3. Deploy to platforms like Heroku, Railway, or DigitalOcean
4. Set up environment variables on your hosting platform

### Frontend Deployment
1. Build the React application:
```bash
cd client
npm run build
```
2. Deploy the build folder to platforms like Netlify, Vercel, or AWS S3
3. Update the API URL in your environment variables

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the documentation
- Review the API endpoints

## 🔮 Future Enhancements

- Video conferencing integration
- Mobile app development
- Advanced analytics dashboard
- AI-powered recommendations
- Multi-language support
- Advanced reporting features
- Integration with external LMS systems
- Real-time chat functionality
- Advanced file management
- Automated grading system

---

Built with ❤️ using modern web technologies for a better learning experience.