import React from 'react';
import { AcademicCapIcon } from '@heroicons/react/24/outline';

const AuthLayout = ({ children }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-primary-100">
      <div className="flex min-h-screen">
        {/* Left side - Branding */}
        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:justify-center lg:px-12 xl:px-16">
          <div className="mx-auto w-full max-w-sm">
            <div className="text-center">
              <div className="mx-auto h-16 w-16 rounded-2xl bg-gradient-to-r from-primary-600 to-primary-800 flex items-center justify-center mb-8">
                <AcademicCapIcon className="h-8 w-8 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-4">
                Welcome to LMS
              </h1>
              <p className="text-lg text-gray-600 mb-8">
                Your comprehensive Learning Management System for modern education
              </p>
              
              <div className="space-y-4 text-left">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-primary-600 text-sm font-semibold">1</span>
                    </div>
                  </div>
                  <div className="ml-4">
                    <h3 className="text-sm font-medium text-gray-900">Easy Course Management</h3>
                    <p className="text-sm text-gray-500">Create, organize, and manage courses effortlessly</p>
                  </div>
                </div>
                
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-primary-600 text-sm font-semibold">2</span>
                    </div>
                  </div>
                  <div className="ml-4">
                    <h3 className="text-sm font-medium text-gray-900">Track Progress</h3>
                    <p className="text-sm text-gray-500">Monitor student progress with detailed analytics</p>
                  </div>
                </div>
                
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-8 w-8 rounded-full bg-primary-100 flex items-center justify-center">
                      <span className="text-primary-600 text-sm font-semibold">3</span>
                    </div>
                  </div>
                  <div className="ml-4">
                    <h3 className="text-sm font-medium text-gray-900">Seamless Communication</h3>
                    <p className="text-sm text-gray-500">Stay connected with announcements and messaging</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right side - Auth form */}
        <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-20 xl:px-24">
          <div className="mx-auto w-full max-w-sm lg:w-96">
            <div className="lg:hidden mb-8 text-center">
              <div className="mx-auto h-12 w-12 rounded-xl bg-gradient-to-r from-primary-600 to-primary-800 flex items-center justify-center mb-4">
                <AcademicCapIcon className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">LMS System</h1>
            </div>
            
            <div className="bg-white rounded-2xl shadow-xl p-8">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;