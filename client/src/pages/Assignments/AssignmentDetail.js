import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const AssignmentDetail = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Assignment Details</h1>
        <p className="text-gray-600">View and manage assignment information</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Assignment Information</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Assignment detail page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssignmentDetail;