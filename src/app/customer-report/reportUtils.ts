// src/app/customer-report/reportUtils.ts

export type ReportItem = {
  id: number;
  steelId: number;
  steelType: string;
  hasDimensions: boolean;
  thickness: number | null;
  width: number | null;
  length: number | null;
  amount: number;
  unitPrice: number;
  weight: number | null;
  total: number;
  isOD: boolean;
  isServices: boolean;
  isPerAmount: boolean;
};

export type ReportOrder = {
  id: number;
  poNumber: string | null;
  codetoinvoice: number;
  status: string;
  date: string;
  subtotal: number;
  grandTotal: number | null;
  items: ReportItem[];
};

export type GroupMode = "size" | "thickness";
export type SortMode = "orders" | "pieces" | "total";

export type PriceRange = { latest: number; min: number; max: number };

export type SizeSummary = {
  key: string;
  steelType: string;
  size: string;
  orders: number;
  pieces: number;
  weight: number;
  total: number;
  pricePerKg: PriceRange | null;
  pricePerPiece: PriceRange | null;
};

// แสดงขนาดรูปแบบเดียวกับใบส่งสินค้า
export function formatSize(item: ReportItem): string {
  if (!item.hasDimensions) return "-";
  const thickness = item.thickness ?? 0;
  const length = item.length ?? 0;
  if (item.isOD) {
    return `${thickness} t OD ${item.width ?? 0}${length ? ` ID ${length}` : ""} mm.`;
  }
  return item.width
    ? `${thickness} x ${item.width} x ${length} mm.`
    : `Ø ${thickness} x ${length} mm.`;
}

function formatThickness(item: ReportItem): string {
  if (!item.hasDimensions) return "-";
  const thickness = item.thickness ?? 0;
  // แยก OD ออกจากเหล็กแผ่น เพราะราคาต่างกันแม้ความหนาเท่ากัน
  if (item.isOD) return `OD หนา ${thickness} mm.`;
  return `${item.width ? "หนา" : "Ø"} ${thickness} mm.`;
}

function addPrice(range: PriceRange | null, price: number): PriceRange | null {
  if (price <= 0) return range;
  if (!range) return { latest: price, min: price, max: price };
  return {
    latest: range.latest,
    min: Math.min(range.min, price),
    max: Math.max(range.max, price),
  };
}

// สรุปเหล็กที่ลูกค้าสั่ง (ไม่รวมงานบริการ)
// orders ต้องเรียงจากใหม่ไปเก่า เพื่อให้ราคาแรกที่พบเป็นราคาล่าสุด
export function summarizeSizes(
  orders: ReportOrder[],
  groupMode: GroupMode,
  sortMode: SortMode,
): SizeSummary[] {
  const groups = new Map<string, SizeSummary>();

  for (const order of orders) {
    const countedInOrder = new Set<string>();

    for (const item of order.items) {
      if (item.isServices) continue;

      const size =
        groupMode === "size" ? formatSize(item) : formatThickness(item);
      const key = `${item.steelId}|${size}`;
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          steelType: item.steelType,
          size,
          orders: 0,
          pieces: 0,
          weight: 0,
          total: 0,
          pricePerKg: null,
          pricePerPiece: null,
        };
        groups.set(key, group);
      }

      if (!countedInOrder.has(key)) {
        countedInOrder.add(key);
        group.orders += 1;
      }
      group.pieces += item.amount;
      group.weight += item.weight ?? 0;
      group.total += item.total;
      if (item.isPerAmount) {
        group.pricePerPiece = addPrice(group.pricePerPiece, item.unitPrice);
      } else {
        group.pricePerKg = addPrice(group.pricePerKg, item.unitPrice);
      }
    }
  }

  return [...groups.values()].sort(
    (a, b) => b[sortMode] - a[sortMode] || b.total - a.total,
  );
}

// ช่วงวันแรกถึงวันสุดท้ายของเดือนปัจจุบัน และวันนี้ ตามเวลาไทย (YYYY-MM-DD)
export function getThaiDates() {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [year, month] = today.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const prefix = today.slice(0, 8);
  return {
    today,
    monthStart: `${prefix}01`,
    monthEnd: `${prefix}${String(lastDay).padStart(2, "0")}`,
  };
}
