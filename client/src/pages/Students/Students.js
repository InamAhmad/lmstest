import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Students = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Students</h1>
        <p className="text-gray-600">Manage student information and enrollment</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Students Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Students management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Students;