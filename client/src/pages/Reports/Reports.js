import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Reports = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <p className="text-gray-600">View analytics and generate reports</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Reports & Analytics</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Reports and analytics page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Reports;