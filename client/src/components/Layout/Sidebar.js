import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import {
  HomeIcon,
  AcademicCapIcon,
  UserGroupIcon,
  ClipboardDocumentCheckIcon,
  CurrencyDollarIcon,
  CalendarDaysIcon,
  DocumentTextIcon,
  ChartBarIcon,
  MegaphoneIcon,
  BookOpenIcon,
  DocumentIcon,
  ChartPieIcon,
  CogIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const Sidebar = () => {
  const { user, isAdmin, isTeacher, isStudent } = useAuth();
  const { sidebarOpen, closeSidebar } = useTheme();
  const location = useLocation();

  const navigation = [
    {
      name: 'Dashboard',
      href: '/dashboard',
      icon: HomeIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Courses',
      href: '/courses',
      icon: AcademicCapIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Students',
      href: '/students',
      icon: UserGroupIcon,
      roles: ['admin', 'teacher'],
    },
    {
      name: 'Attendance',
      href: '/attendance',
      icon: ClipboardDocumentCheckIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Fees',
      href: '/fees',
      icon: CurrencyDollarIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Timetables',
      href: '/timetables',
      icon: CalendarDaysIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Assignments',
      href: '/assignments',
      icon: DocumentTextIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Grades',
      href: '/grades',
      icon: ChartBarIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Announcements',
      href: '/announcements',
      icon: MegaphoneIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Resources',
      href: '/resources',
      icon: BookOpenIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Certificates',
      href: '/certificates',
      icon: DocumentIcon,
      roles: ['admin', 'teacher', 'student'],
    },
    {
      name: 'Reports',
      href: '/reports',
      icon: ChartPieIcon,
      roles: ['admin', 'teacher'],
    },
    {
      name: 'Settings',
      href: '/settings',
      icon: CogIcon,
      roles: ['admin', 'teacher', 'student'],
    },
  ];

  const filteredNavigation = navigation.filter(item => 
    item.roles.includes(user?.role)
  );

  return (
    <div className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center justify-between px-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="h-8 w-8 rounded-lg bg-gradient-to-r from-primary-600 to-primary-800 flex items-center justify-center">
                <AcademicCapIcon className="h-5 w-5 text-white" />
              </div>
            </div>
            <div className="ml-3">
              <h1 className="text-lg font-semibold text-gray-900">LMS</h1>
              <p className="text-xs text-gray-500">Learning Management</p>
            </div>
          </div>
          <button
            onClick={closeSidebar}
            className="lg:hidden rounded-md p-2 text-gray-400 hover:text-gray-500 hover:bg-gray-100"
          >
            <XMarkIcon className="h-6 w-6" />
          </button>
        </div>

        {/* User info */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center">
                <span className="text-sm font-medium text-primary-700">
                  {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
                </span>
              </div>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-900">
                {user?.firstName} {user?.lastName}
              </p>
              <p className="text-xs text-gray-500 capitalize">
                {user?.role}
                {user?.studentId && ` • ${user.studentId}`}
                {user?.employeeId && ` • ${user.employeeId}`}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-4 space-y-1 overflow-y-auto">
          {filteredNavigation.map((item) => {
            const isActive = location.pathname === item.href || 
              (item.href !== '/dashboard' && location.pathname.startsWith(item.href));
            
            return (
              <NavLink
                key={item.name}
                to={item.href}
                onClick={closeSidebar}
                className={`
                  group flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors
                  ${isActive
                    ? 'bg-primary-100 text-primary-700 border-r-2 border-primary-600'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
              >
                <item.icon
                  className={`
                    mr-3 h-5 w-5 flex-shrink-0 transition-colors
                    ${isActive ? 'text-primary-600' : 'text-gray-400 group-hover:text-gray-500'}
                  `}
                />
                {item.name}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200">
          <div className="text-xs text-gray-500 text-center">
            <p>LMS System v1.0</p>
            <p className="mt-1">© 2024 All rights reserved</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Sidebar;