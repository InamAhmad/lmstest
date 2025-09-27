import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Courses = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Courses</h1>
        <p className="text-gray-600">Manage and view all courses</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Courses Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Courses management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Courses;