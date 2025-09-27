import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const CourseDetail = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Course Details</h1>
        <p className="text-gray-600">View and manage course information</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Course Information</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Course detail page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default CourseDetail;