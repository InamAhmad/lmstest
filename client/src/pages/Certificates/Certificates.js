import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Certificates = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Certificates</h1>
        <p className="text-gray-600">View and manage certificates</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Certificate Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Certificate management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Certificates;