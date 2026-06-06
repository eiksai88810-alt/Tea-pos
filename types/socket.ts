/**
 * Shared Socket Event Types for POS System
 */

export enum SocketEvent {
  // Order Events
  ORDER_CREATED = "ORDER_CREATED",
  ORDER_UPDATED = "ORDER_UPDATED",
  ORDER_READY = "ORDER_READY",
  ORDER_DELAYED = "ORDER_DELAYED",
  
  // Item Events
  ITEM_DELIVERED = "ITEM_DELIVERED",
  
  // Payment Events
  PAYMENT_REQUESTED = "PAYMENT_REQUESTED",
  PAYMENT_CONFIRMED = "PAYMENT_CONFIRMED",
}

export interface SocketData {
  userId: string;
  role: "ADMIN" | "WAITER";
  restaurantId: string;
}

export type OrderPayload = {
  id: string;
  tableId?: string | null;
  status: string;
  totalAmount: number;
  [key: string]: unknown;
};

export interface ServerToClientEvents {
  [SocketEvent.ORDER_CREATED]: (order: OrderPayload) => void;
  [SocketEvent.ORDER_UPDATED]: (order: OrderPayload) => void;
  [SocketEvent.ORDER_READY]: (data: { orderId: string; tableId: string }) => void;
  [SocketEvent.ORDER_DELAYED]: (data: { orderId: string; tableId?: string | null }) => void;
  [SocketEvent.ITEM_DELIVERED]: (data: { orderId: string; itemId: string; waiterId: string }) => void;
  [SocketEvent.PAYMENT_REQUESTED]: (data: { orderId: string; amount: number; method: string }) => void;
  [SocketEvent.PAYMENT_CONFIRMED]: (data: { orderId: string; paymentId: string }) => void;
  message: (room: string, content: string) => void;
}

export interface ClientToServerEvents {
  join: (room: string) => void;
  leave: (room: string) => void;
}
