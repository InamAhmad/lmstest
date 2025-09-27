import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Resources = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Resources</h1>
        <p className="text-gray-600">Access and manage learning resources</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Resource Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Resource management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Resources;