import React from 'react';
import { useQuery } from 'react-query';
import { reportsAPI } from '../../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';
import Badge from '../../components/UI/Badge';
import { 
  AcademicCapIcon, 
  ClipboardDocumentCheckIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
  ChartBarIcon,
  ClockIcon,
  CalendarDaysIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';
import LoadingSpinner from '../../components/UI/LoadingSpinner';

const StudentDashboard = () => {
  const { data: dashboardData, isLoading, error } = useQuery(
    'studentDashboard',
    () => reportsAPI.getDashboard(),
    {
      refetchInterval: 30000, // Refetch every 30 seconds
    }
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <p className="text-red-600">Error loading dashboard data</p>
      </div>
    );
  }

  const { 
    overview, 
    enrolledCourses, 
    recentAssignments, 
    attendanceStats, 
    gradeStats, 
    feeStatus, 
    recentAnnouncements, 
    upcomingClasses 
  } = dashboardData?.data || {};

  const stats = [
    {
      name: 'Enrolled Courses',
      value: overview?.enrolledCourses || 0,
      icon: AcademicCapIcon,
      description: 'Active courses you are taking',
    },
    {
      name: 'Attendance Rate',
      value: `${attendanceStats?.attendancePercentage || 0}%`,
      icon: ClipboardDocumentCheckIcon,
      description: 'Your overall attendance',
    },
    {
      name: 'Current GPA',
      value: gradeStats?.averageGPA?.toFixed(2) || '0.00',
      icon: ChartBarIcon,
      description: 'Your academic performance',
    },
    {
      name: 'Pending Assignments',
      value: overview?.pendingAssignments || 0,
      icon: DocumentTextIcon,
      description: 'Assignments due soon',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Student Dashboard</h1>
        <p className="text-gray-600">Track your academic progress and stay updated</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name}>
            <CardContent className="p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <stat.icon className="h-8 w-8 text-primary-600" />
                </div>
                <div className="ml-5 w-0 flex-1">
                  <dl>
                    <dt className="text-sm font-medium text-gray-500 truncate">
                      {stat.name}
                    </dt>
                    <dd className="text-2xl font-semibold text-gray-900">
                      {stat.value}
                    </dd>
                    <dd className="text-xs text-gray-500">
                      {stat.description}
                    </dd>
                  </dl>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Enrolled Courses */}
        <Card>
          <CardHeader>
            <CardTitle>Your Courses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {enrolledCourses?.map((course) => (
                <div key={course._id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-medium text-gray-900">
                        {course.title}
                      </h3>
                      <p className="text-sm text-gray-500">
                        {course.code} • {course.instructor?.firstName} {course.instructor?.lastName}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500">
                        {new Date(course.startDate).toLocaleDateString()} - {new Date(course.endDate).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Recent Assignments */}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming Assignments</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentAssignments?.slice(0, 5).map((assignment) => {
                const isOverdue = new Date(assignment.dueDate) < new Date();
                const isDueSoon = new Date(assignment.dueDate) <= new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
                
                return (
                  <div key={assignment._id} className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <DocumentTextIcon className={`h-5 w-5 ${isOverdue ? 'text-red-500' : isDueSoon ? 'text-yellow-500' : 'text-gray-400'}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">
                        {assignment.title}
                      </p>
                      <p className="text-sm text-gray-500">
                        {assignment.course?.title}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <ClockIcon className="h-4 w-4 text-gray-400" />
                      <span className={`text-xs ${isOverdue ? 'text-red-600' : isDueSoon ? 'text-yellow-600' : 'text-gray-500'}`}>
                        {new Date(assignment.dueDate).toLocaleDateString()}
                      </span>
                      {isOverdue && (
                        <ExclamationTriangleIcon className="h-4 w-4 text-red-500" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fee Status */}
      <Card>
        <CardHeader>
          <CardTitle>Fee Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                ${feeStatus?.paidAmount?.toLocaleString() || 0}
              </div>
              <div className="text-sm text-gray-500">Paid</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                ${feeStatus?.pendingAmount?.toLocaleString() || 0}
              </div>
              <div className="text-sm text-gray-500">Pending</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {feeStatus?.overdueFees || 0}
              </div>
              <div className="text-sm text-gray-500">Overdue</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Upcoming Classes */}
      <Card>
        <CardHeader>
          <CardTitle>Upcoming Classes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {upcomingClasses?.slice(0, 5).map((classItem) => (
              <div key={classItem._id} className="flex items-center space-x-3">
                <div className="flex-shrink-0">
                  <CalendarDaysIcon className="h-5 w-5 text-gray-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900">
                    {classItem.course?.title}
                  </p>
                  <p className="text-sm text-gray-500">
                    {classItem.instructor?.firstName} {classItem.instructor?.lastName} • {classItem.room}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">
                    {classItem.dayOfWeek}
                  </p>
                  <p className="text-xs text-gray-500">
                    {classItem.startTime} - {classItem.endTime}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Announcements */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentAnnouncements?.map((announcement) => (
              <div key={announcement._id} className="border-l-4 border-primary-500 pl-3">
                <p className="text-sm font-medium text-gray-900">
                  {announcement.title}
                </p>
                <p className="text-xs text-gray-500">
                  by {announcement.createdBy?.firstName} {announcement.createdBy?.lastName} • {new Date(announcement.publishDate).toLocaleDateString()}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default StudentDashboard;