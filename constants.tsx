
import React from 'react';
import { 
  Truck, 
  Settings, 
  ShoppingCart, 
  User, 
  LogOut, 
  Plus, 
  Check, 
  X, 
  Upload, 
  Download,
  LayoutDashboard,
  Box,
  Bell,
  Info
} from 'lucide-react';

export const ICONS = {
  Truck: <Truck size={20} />,
  Settings: <Settings size={20} />,
  ShoppingCart: <ShoppingCart size={20} />,
  User: <User size={20} />,
  LogOut: <LogOut size={20} />,
  Plus: <Plus size={20} />,
  Check: <Check size={20} />,
  X: <X size={20} />,
  Upload: <Upload size={20} />,
  Download: <Download size={20} />,
  LayoutDashboard: <LayoutDashboard size={20} />,
  Box: <Box size={20} />,
  Bell: <Bell size={20} />,
  Info: <Info size={20} />,
};

export const INITIAL_MACHINES = [
  { id: '1', category: 'Excavators', modelName: 'MX-200', specification: '20 Ton Payload, 150HP Engine', price: 4500000, imageUrl: 'https://picsum.photos/seed/ex1/400/300' },
  { id: '2', category: 'Excavators', modelName: 'MX-500', specification: '50 Ton Payload, 400HP Engine', price: 12000000, imageUrl: 'https://picsum.photos/seed/ex2/400/300' },
  { id: '3', category: 'Loaders', modelName: 'WL-10', specification: '3 Ton Payload, Compact Design', price: 2500000, imageUrl: 'https://picsum.photos/seed/lo1/400/300' },
  { id: '4', category: 'Loaders', modelName: 'WL-50', specification: '10 Ton Payload, High Capacity', price: 6500000, imageUrl: 'https://picsum.photos/seed/lo2/400/300' },
  { id: '5', category: 'Compactors', modelName: 'RC-8', specification: 'Single Drum, 8 Ton Static Weight', price: 3200000, imageUrl: 'https://picsum.photos/seed/co1/400/300' },
];

export const INITIAL_CONFIG = {
  companyName: 'IndiMach Construction Solutions',
  logoUrl: 'https://picsum.photos/seed/logo/100/100'
};
