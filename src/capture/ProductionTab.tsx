ProductionTab.tsx
Instructions
This component represents the Production Tab for the application. It provides an interface to view, filter, and manage production items or batches.
Features
Item Listing: Displays production items with status, quantity, and assigned operator.
Filtering & Search: Filter items by status (Pending, In Progress, Completed) or search by item name.
Status Updates: Allows updating the status of individual production items.
---
Code
import React, { useState } from 'react';

interface ProductionItem {
  id: string;
  name: string;
  status: 'Pending' | 'In Progress' | 'Completed';
  quantity: number;
  operator: string;
}

const initialItems: ProductionItem[] = [
  { id: '1', name: 'Widget A', status: 'In Progress', quantity: 150, operator: 'John Doe' },
  { id: '2', name: 'Gadget B', status: 'Pending', quantity: 200, operator: 'Jane Smith' },
  { id: '3', name: 'Component C', status: 'Completed', quantity: 75, operator: 'Alice Johnson' },
];

export const ProductionTab: React.FC = () => {
  const [items, setItems] = useState<ProductionItem[]>(initialItems);
  const [filter, setFilter] = useState<string>('All');

  const handleStatusChange = (id: string, newStatus: 'Pending' | 'In Progress' | 'Completed') => {
    setItems(items.map(item => item.id === id ? { ...item, status: newStatus } : item));
  };

  const filteredItems = filter === 'All' ? items : items.filter(item => item.status === filter);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Production Dashboard</h1>
      
      <div className="flex gap-2 mb-4">
        {['All', 'Pending', 'In Progress', 'Completed'].map(status => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded ${filter === status ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-800'}`}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="bg-white shadow rounded-lg overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Item Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Quantity</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Operator</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {filteredItems.map(item => (
              <tr key={item.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{item.name}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.quantity}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.operator}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  <select
                    value={item.status}
                    onChange={(e) => handleStatusChange(item.id, e.target.value as any)}
                    className="border rounded p-1"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductionTab;
