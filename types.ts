
export type Role = 'ADMIN' | 'DEALER';

export interface Notification {
  id: string;
  userId: string;
  message: string;
  timestamp: string;
  read: boolean;
  orderId?: string;
}

export interface User {
  id: string;
  username: string;
  role: Role;
  dealerInfo?: DealerInfo;
}

export interface DealerInfo {
  companyName: string;
  gstNumber: string;
  billingAddress: string;
  deliveryAddress: string;
  contactNumber: string;
  dispatchCity: string;
}

export interface Machine {
  id: string;
  category: string;
  modelName: string;
  specification: string;
  price: number;
  imageUrl: string;
}

export interface CartItem {
  machineId: string;
  modelName: string;
  category: string;
  price: number;
  quantity: number;
  imageUrl: string;
}

export enum OrderStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  PAID = 'PAID'
}

export interface Order {
  id: string;
  dealerId: string;
  dealerName: string;
  machineId: string;
  modelName: string;
  category: string;
  quantity: number;
  priceAtOrder: number;
  status: OrderStatus;
  timestamp: string;
  receiptUrl?: string;
  rejectionReason?: string;
  dispatchCity?: string;
}

export interface AppConfig {
  companyName: string;
  logoUrl: string;
  apiEndpoint?: string; // URL for Google Sheet API (Sheety/Stein)
}
