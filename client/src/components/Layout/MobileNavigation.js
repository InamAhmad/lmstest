import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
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
} from '@heroicons/react/24/outline';

const MobileNavigation = () => {
  const { user } = useAuth();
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

  // Filter navigation based on user role and show only first 5 items for mobile
  const filteredNavigation = navigation
    .filter(item => item.roles.includes(user?.role))
    .slice(0, 5);

  return (
    <nav className="mobile-nav">
      <div className="flex items-center justify-around h-16">
        {filteredNavigation.map((item) => {
          const isActive = location.pathname === item.href || 
            (item.href !== '/dashboard' && location.pathname.startsWith(item.href));
          
          return (
            <NavLink
              key={item.name}
              to={item.href}
              className={`
                flex flex-col items-center justify-center px-2 py-1 rounded-lg transition-colors
                ${isActive
                  ? 'text-primary-600 bg-primary-50'
                  : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }
              `}
            >
              <item.icon className="h-5 w-5 mb-1" />
              <span className="text-xs font-medium">{item.name}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileNavigation;