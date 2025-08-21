import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Truck, Filter, Package, Clock, CheckCircle, AlertTriangle } from 'lucide-react';
import io from 'socket.io-client';

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5004";

const DeliveryDashboard = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [filteredDeliveries, setFilteredDeliveries] = useState([]);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    fetchDeliveries();

    const newSocket = io(API_URL, {
      withCredentials: true,
      transports: ['websocket'],
    });

    newSocket.on('connect', () => {
      console.log('Socket connected:', newSocket.id);
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
      console.log('Socket disconnected');
    };
  }, []);

  useEffect(() => {
    if (socket) {
      socket.on('deliveryUpdated', (updatedDelivery) => {
        setDeliveries((prev) =>
          prev.map((delivery) => (delivery._id === updatedDelivery._id ? updatedDelivery : delivery))
        );
      });

      socket.on('newDelivery', (newDelivery) => {
        setDeliveries((prev) => [...prev, newDelivery]);
      });

      socket.on('connect_error', (err) => {
        console.error('Socket connection error:', err.message);
        toast.error('Socket connection lost');
      });
    }

    return () => {
      if (socket) {
        socket.off('deliveryUpdated');
        socket.off('newDelivery');
        socket.off('connect_error');
      }
    };
  }, [socket]);

  useEffect(() => {
    filterDeliveries();
  }, [deliveries, statusFilter]);

  const fetchDeliveries = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Authentication token missing. Please login.');
        return;
      }
      setLoading(true);
      const response = await axios.get(`${API_URL}/api/deliveries`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDeliveries(response.data || []);
    } catch (error) {
      console.error('Error fetching deliveries:', error);
      toast.error('Failed to fetch deliveries');
    } finally {
      setLoading(false);
    }
  };

  const filterDeliveries = () => {
    if (statusFilter === 'all') {
      setFilteredDeliveries(deliveries);
    } else {
      setFilteredDeliveries(deliveries.filter((delivery) => delivery.status === statusFilter));
    }
  };

  const updateDeliveryStatus = async (deliveryId, status) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Authentication token missing. Please login.');
        return;
      }
      await axios.put(
        `${API_URL}/api/deliveries/${deliveryId}`,
        { status },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      toast.success('Delivery status updated successfully');
    } catch (error) {
      console.error('Error updating delivery:', error);
      toast.error('Failed to update delivery status');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'ready':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'delivering':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'delivered':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending':
        return <Clock className="w-4 h-4" />;
      case 'ready':
        return <Package className="w-4 h-4" />;
      case 'delivering':
        return <Truck className="w-4 h-4" />;
      case 'delivered':
        return <CheckCircle className="w-4 h-4" />;
      default:
        return <AlertTriangle className="w-4 h-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4 md:mb-0">Delivery Dashboard</h1>
          <div className="flex items-center space-x-4 bg-white p-2 rounded-lg shadow-sm">
            <Filter className="w-5 h-5 text-gray-500" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-select block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
            >
              <option value="all">All Deliveries</option>
              <option value="pending">Pending</option>
              <option value="ready">Ready</option>
              <option value="delivering">Delivering</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="text-center text-gray-500">Loading deliveries...</p>
        ) : filteredDeliveries.length === 0 ? (
          <p className="text-center text-gray-500">No deliveries found.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredDeliveries.map((delivery) => {
              const patientName = delivery?.dietChartId?.patientId?.name || 'Unknown Patient';
              const roomNumber = delivery?.dietChartId?.patientId?.roomNumber || 'N/A';
              const mealDetails = delivery?.dietChartId?.[delivery.mealType] || {};

              return (
                <div
                  key={delivery._id}
                  className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow duration-200 overflow-hidden"
                >
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-xl font-semibold text-gray-900">{patientName}</h2>
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(
                          delivery.status
                        )}`}
                      >
                        {getStatusIcon(delivery.status)}
                        <span className="ml-2 capitalize">{delivery.status}</span>
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-center text-gray-600">
                        <Package className="w-5 h-5 mr-2" />
                        <span>Room {roomNumber}</span>
                      </div>
                      <div className="flex items-center text-gray-600">
                        <Clock className="w-5 h-5 mr-2" />
                        <span className="capitalize">{delivery.mealType} Meal</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <h3 className="text-lg font-medium text-gray-900 mb-2">Meal Details</h3>
                      <div className="space-y-2 text-sm text-gray-600">
                        <p>
                          <span className="font-medium">Ingredients:</span>{' '}
                          {mealDetails.ingredients?.join(', ') || 'N/A'}
                        </p>
                        <p>
                          <span className="font-medium">Instructions:</span>{' '}
                          {mealDetails.instructions?.join(', ') || 'N/A'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6">
                      <select
                        value={delivery.status}
                        onChange={(e) => updateDeliveryStatus(delivery._id, e.target.value)}
                        className="block w-full px-4 py-2 text-base border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors duration-200"
                      >
                        <option value="pending">Pending</option>
                        <option value="ready">Ready</option>
                        <option value="delivering">Delivering</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default DeliveryDashboard;
