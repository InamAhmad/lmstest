import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Fees = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Fees</h1>
        <p className="text-gray-600">Manage fee collection and payments</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Fee Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Fee management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Fees;