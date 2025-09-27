import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/UI/Card';

const Announcements = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Announcements</h1>
        <p className="text-gray-600">View and manage announcements</p>
      </div>
      
      <Card>
        <CardHeader>
          <CardTitle>Announcement Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Announcement management page is under development.</p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Announcements;