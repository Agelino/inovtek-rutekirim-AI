export type NavTab =
  | "ringkasan"
  | "pesanan"
  | "inventori"
  | "pengiriman"
  | "ai-assistant"
  | "riwayat"
  | "pengaturan";

export type OrderStatus =
  | "Menunggu approval"
  | "Stok perlu dicek"
  | "Diproses"
  | "Siap dikirim"
  | "Dikirim"
  | "Ditolak";

export type PriorityLevel = "Tinggi" | "Sedang" | "Normal";

export type CustomerType = "Penyedia Dapur" | "Distributor Pangan" | "Ritel";

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  reserved: number;
  minStock: number;
  warehouseRack: string;
  lastUpdated: string;
}

export interface Order {
  id: string;
  customer: string;
  customerType: CustomerType;
  destination: string;
  itemId: string;
  itemName: string;
  sku: string;
  quantity: number;
  unit: string;
  status: OrderStatus;
  priority: PriorityLevel;
  deadline: string;
  proposedSlot: string;
  proposedCourier: string;
  rawChat: string;
  aiConfidenceNote: string;
  sopReference: string;
  source: "AI Chat" | "Manual" | "WhatsApp";
  createdAt: string;
  clarificationNote?: string;
  clarificationSent?: boolean;
  waUser?: string;
  waThread?: string; // ID of the first message; orders from one conversation share it
}

export interface DeliveryItem {
  id: string;
  orderId: string;
  customer: string;
  destination: string;
  summaryItem: string;
  quantity: number;
  unit: string;
  priority: PriorityLevel;
  scheduledSlot: string;
  deadline: string;
  courier: string;
  status: "Siap dikirim" | "Dalam perjalanan" | "Terkirim";
  approvedBy: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  actor: "AI Agent" | "Admin Gudang";
  action: string;
  targetId: string;
  detail: string;
  type: "ai" | "approval" | "stock" | "delivery" | "warning";
}

export interface SopRule {
  id: string;
  code: string;
  title: string;
  rule: string;
  active: boolean;
}

export interface ValidatedExtractionItem {
  requestedName: string;
  matchedItemId: string | null;
  matchedName: string;
  matchedSku: string;
  quantity: number;
  unit: string;
  dbStockTotal: number;
  dbStockReserved: number;
  dbStockAvailable: number;
  stockSufficient: boolean;
  conflictReason: string | null;
}

export interface ExtractionResult {
  customerName: string;
  customerType: CustomerType;
  destination: string;
  deadline: string;
  priority: PriorityLevel;
  proposedSlot: string;
  proposedCourier: string;
  missingFields: string[];
  clarificationQuestion: string;
  items: ValidatedExtractionItem[];
  hasStockConflict: boolean;
  hasMissingFields: boolean;
  matchedSop: SopRule | null;
  validationSummary: string;
}

export interface AppData {
  orders: Order[];
  inventory: InventoryItem[];
  deliveries: DeliveryItem[];
  logs: ActivityLogEntry[];
  sops: SopRule[];
}

export type RecordChange = {
  [K in keyof AppData]: { collection: K; record: AppData[K][number] };
}[keyof AppData];
