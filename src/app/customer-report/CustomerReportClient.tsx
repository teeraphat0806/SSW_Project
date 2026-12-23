// src/app/customer-report/CustomerReportClient.tsx
"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDebounce } from "@uidotdev/usehooks";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Loader2,
  Search,
  X,
} from "lucide-react";
import {
  formatSize,
  getThaiDates,
  summarizeSizes,
  type GroupMode,
  type PriceRange,
  type ReportOrder,
  type SortMode,
} from "./reportUtils";

type Customer = { id: number; name: string; tel: string | null };
type RangeMode = "month" | "custom" | "all";
type SizeView = { groupMode: GroupMode; sortMode: SortMode };
type ReportProps = {
  orders: ReportOrder[];
  view: SizeView;
  onViewChange: (view: SizeView) => void;
};
type ReportResult = { url: string; orders: ReportOrder[]; error: string | null };

const RANGE_OPTIONS: { value: RangeMode; label: string }[] = [
  { value: "month", label: "เดือนนี้" },
  { value: "custom", label: "กำหนดช่วง" },
  { value: "all", label: "ทั้งหมด" },
];

const GROUP_OPTIONS: { value: GroupMode; label: string }[] = [
  { value: "size", label: "ขนาดเต็ม" },
  { value: "thickness", label: "ความหนา" },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "รอตัด",
  cutting: "กำลังตัด",
  weighing: "ชั่งน้ำหนัก",
  ready: "พร้อมส่ง",
  shipped: "กำลังส่ง",
  completed: "เสร็จสิ้น",
};

const SIZE_STEP = 10;
const ORDERS_PER_PAGE = 10;

const CARD =
  "bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-zinc-100 dark:border-zinc-800";
const FIELD =
  "p-2 border border-zinc-200 dark:border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-zinc-900 text-sm";
const HEAD_ROW =
  "bg-zinc-50 dark:bg-zinc-950/50 border-b border-zinc-100 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 text-sm";

const money = (value: number) =>
  value.toLocaleString("th-TH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const decimal = (value: number) =>
  value.toLocaleString("th-TH", { maximumFractionDigits: 2 });
const thaiDate = (iso: string) =>
  new Date(iso).toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

export default function CustomerReportClient() {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [rangeMode, setRangeMode] = useState<RangeMode>("month");
  const [customFrom, setCustomFrom] = useState(() => getThaiDates().monthStart);
  const [customTo, setCustomTo] = useState(() => getThaiDates().today);
  // เก็บไว้ที่นี่เพื่อให้ตัวเลือกไม่ถูกรีเซ็ตเมื่อเปลี่ยนลูกค้าหรือช่วงเวลา
  const [view, setView] = useState<SizeView>({
    groupMode: "size",
    sortMode: "orders",
  });
  const [result, setResult] = useState<ReportResult | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const invalidRange =
    rangeMode === "custom" &&
    Boolean(customFrom && customTo && customFrom > customTo);

  const url = useMemo(() => {
    if (!customer || invalidRange) return null;
    const params = new URLSearchParams({ customerId: String(customer.id) });
    if (rangeMode === "month") {
      const { monthStart, monthEnd } = getThaiDates();
      params.set("from", monthStart);
      params.set("to", monthEnd);
    } else if (rangeMode === "custom") {
      if (customFrom) params.set("from", customFrom);
      if (customTo) params.set("to", customTo);
    }
    return `/api/report/customer-orders?${params}`;
  }, [customer, rangeMode, customFrom, customTo, invalidRange]);

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(url, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.status === 401) {
          setResult({
            url,
            orders: [],
            error: "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่",
          });
          return;
        }
        if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
        const json = await res.json();
        setResult({ url, orders: json.data, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setResult({ url, orders: [], error: "ไม่สามารถดึงข้อมูลรายงานได้" });
      }
    })();

    return () => controller.abort();
  }, [url, retryCount]);

  // แสดงเฉพาะผลที่ตรงกับตัวกรองปัจจุบัน
  const current = url && result?.url === url ? result : null;

  return (
    <div className="min-h-screen bg-zinc-50/50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold">รายงานการสั่งซื้อของลูกค้า</h1>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm">
            ดูใบ PO ของลูกค้า ขนาดเหล็กที่สั่งบ่อย และราคาที่เคยขาย
          </p>
        </div>

        <div
          className={`${CARD} p-4 flex flex-col lg:flex-row lg:items-center gap-4`}
        >
          <CustomerPicker selected={customer} onSelect={setCustomer} />
          <Segmented
            label="ช่วงเวลา"
            options={RANGE_OPTIONS}
            value={rangeMode}
            onChange={setRangeMode}
          />
          {rangeMode === "custom" && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <input
                type="date"
                aria-label="ตั้งแต่วันที่"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className={FIELD}
              />
              <span>ถึง</span>
              <input
                type="date"
                aria-label="ถึงวันที่"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className={FIELD}
              />
            </div>
          )}
        </div>

        {!customer ? (
          <Message>ค้นหาและเลือกลูกค้าเพื่อดูรายงาน</Message>
        ) : invalidRange ? (
          <Message>วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด</Message>
        ) : !current ? (
          <Message>
            <Loader2 className="w-8 h-8 animate-spin text-blue-500 mx-auto mb-2" />
            กำลังโหลดข้อมูล...
          </Message>
        ) : current.error ? (
          <Message>
            <p>{current.error}</p>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setRetryCount((count) => count + 1);
              }}
              className="mt-3 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm"
            >
              ลองใหม่
            </button>
          </Message>
        ) : current.orders.length === 0 ? (
          <Message>ไม่พบใบ PO ของลูกค้ารายนี้ในช่วงเวลาที่เลือก</Message>
        ) : (
          <Report
            key={current.url}
            orders={current.orders}
            view={view}
            onViewChange={setView}
          />
        )}
      </div>
    </div>
  );
}

function Report({ orders, view, onViewChange }: ReportProps) {
  const items = orders.flatMap((order) => order.items);
  const steelItems = items.filter((item) => !item.isServices);
  const stats = [
    { label: "จำนวนใบ PO", value: orders.length.toLocaleString("th-TH") },
    {
      label: "จำนวนเหล็ก (ชิ้น)",
      value: decimal(steelItems.reduce((sum, item) => sum + item.amount, 0)),
    },
    {
      label: "น้ำหนักเหล็กรวม (กก.)",
      value: decimal(
        steelItems.reduce((sum, item) => sum + (item.weight ?? 0), 0),
      ),
    },
    {
      label: "ยอดรวมก่อน VAT (บาท)",
      value: money(items.reduce((sum, item) => sum + item.total, 0)),
    },
  ];

  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className={`${CARD} p-4`}>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {stat.label}
            </p>
            <p className="text-xl md:text-2xl font-bold tabular-nums">
              {stat.value}
            </p>
          </div>
        ))}
      </div>
      <SizeTable orders={orders} view={view} onViewChange={onViewChange} />
      <OrderTable orders={orders} />
    </>
  );
}

function SizeTable({ orders, view, onViewChange }: ReportProps) {
  const { groupMode, sortMode } = view;
  const [visible, setVisible] = useState(SIZE_STEP);

  const sizes = useMemo(
    () => summarizeSizes(orders, groupMode, sortMode),
    [orders, groupMode, sortMode],
  );

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">เหล็กที่ลูกค้าสั่งบ่อย</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {sizes.length.toLocaleString("th-TH")} รายการ ไม่รวมงานบริการ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            label="จัดกลุ่มตาม"
            options={GROUP_OPTIONS}
            value={groupMode}
            onChange={(value) => {
              onViewChange({ ...view, groupMode: value });
              setVisible(SIZE_STEP);
            }}
          />
          <select
            aria-label="เรียงตาม"
            value={sortMode}
            onChange={(e) =>
              onViewChange({ ...view, sortMode: e.target.value as SortMode })
            }
            className={FIELD}
          >
            <option value="orders">สั่งบ่อยที่สุด</option>
            <option value="pieces">จำนวนชิ้นมากที่สุด</option>
            <option value="total">ยอดเงินมากที่สุด</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm min-w-200">
          <thead>
            <tr className={HEAD_ROW}>
              <th className="p-3 font-medium text-center w-12">#</th>
              <th className="p-3 font-medium">ชนิดเหล็ก</th>
              <th className="p-3 font-medium">ขนาด</th>
              <th className="p-3 font-medium text-right">จำนวน PO</th>
              <th className="p-3 font-medium text-right">จำนวนชิ้น</th>
              <th className="p-3 font-medium text-right">น้ำหนัก (กก.)</th>
              <th className="p-3 font-medium text-right">ราคาล่าสุด (บาท)</th>
              <th className="p-3 font-medium text-right">ยอดรวม (บาท)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {sizes.length === 0 && (
              <tr>
                <td colSpan={8} className="p-8 text-center text-zinc-500">
                  ไม่มีรายการเหล็กในช่วงนี้
                </td>
              </tr>
            )}
            {sizes.slice(0, visible).map((row, index) => (
              <tr key={row.key}>
                <td className="p-3 text-center text-zinc-400">{index + 1}</td>
                <td className="p-3 font-semibold">{row.steelType}</td>
                <td className="p-3 whitespace-nowrap">{row.size}</td>
                <td className="p-3 text-right tabular-nums">{row.orders}</td>
                <td className="p-3 text-right tabular-nums">
                  {decimal(row.pieces)}
                </td>
                <td className="p-3 text-right tabular-nums">
                  {row.weight > 0 ? decimal(row.weight) : "-"}
                </td>
                <td className="p-3 text-right tabular-nums">
                  <Price range={row.pricePerKg} unit="กก." />
                  <Price range={row.pricePerPiece} unit="ชิ้น" />
                  {!row.pricePerKg && !row.pricePerPiece && "-"}
                </td>
                <td className="p-3 text-right tabular-nums">
                  {money(row.total)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible < sizes.length && (
        <button
          type="button"
          onClick={() => setVisible((count) => count + SIZE_STEP * 2)}
          className="w-full p-3 text-sm text-blue-600 dark:text-blue-400 border-t border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800"
        >
          แสดงเพิ่ม (เหลืออีก {(sizes.length - visible).toLocaleString("th-TH")}{" "}
          รายการ)
        </button>
      )}
    </section>
  );
}

function Price({ range, unit }: { range: PriceRange | null; unit: string }) {
  if (!range) return null;
  return (
    <div className="whitespace-nowrap">
      {money(range.latest)} / {unit}
      {range.min !== range.max && (
        <div className="text-xs text-zinc-500 dark:text-zinc-400">
          ช่วงราคา {money(range.min)} - {money(range.max)}
        </div>
      )}
    </div>
  );
}

function OrderTable({ orders }: { orders: ReportOrder[] }) {
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const totalPages = Math.ceil(orders.length / ORDERS_PER_PAGE);
  const pageOrders = orders.slice(
    (page - 1) * ORDERS_PER_PAGE,
    page * ORDERS_PER_PAGE,
  );

  return (
    <section className={`${CARD} overflow-hidden`}>
      <div className="p-4">
        <h2 className="text-lg font-semibold">รายการใบ PO</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          กดที่ใบ PO เพื่อดูรายการเหล็ก ไม่รวมออเดอร์ที่ยกเลิก
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm min-w-200">
          <thead>
            <tr className={HEAD_ROW}>
              <th className="p-3 font-medium">เลขที่ PO</th>
              <th className="p-3 font-medium">วันที่</th>
              <th className="p-3 font-medium">สถานะ</th>
              <th className="p-3 font-medium text-right">รายการ</th>
              <th className="p-3 font-medium text-right">ก่อน VAT (บาท)</th>
              <th className="p-3 font-medium text-right">รวม VAT (บาท)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {pageOrders.map((order) => {
              const isOpen = openId === order.id;
              return (
                <Fragment key={order.id}>
                  <tr className="hover:bg-blue-50/50 dark:hover:bg-blue-900/10">
                    <td className="p-3">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenId(isOpen ? null : order.id)}
                        className="flex items-center gap-2 text-left"
                      >
                        <ChevronDown
                          size={16}
                          className={`shrink-0 transition-transform ${isOpen ? "" : "-rotate-90"}`}
                        />
                        <span>
                          <span className="block font-semibold">
                            {order.poNumber || "ไม่ระบุเลข PO"}
                          </span>
                          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                            ออเดอร์ #{order.codetoinvoice}
                          </span>
                        </span>
                      </button>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      {thaiDate(order.date)}
                    </td>
                    <td className="p-3">
                      {STATUS_LABELS[order.status] ?? order.status}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {order.items.length}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {money(order.subtotal)}
                    </td>
                    <td className="p-3 text-right tabular-nums">
                      {order.grandTotal == null ? "-" : money(order.grandTotal)}
                    </td>
                  </tr>
                  {isOpen && (
                    <tr>
                      <td
                        colSpan={6}
                        className="p-4 bg-zinc-50 dark:bg-zinc-950/50"
                      >
                        <OrderItems order={order} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-sm">
          <span className="text-zinc-500 dark:text-zinc-400">
            หน้า {page} จาก {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="หน้าก่อนหน้า"
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="px-3 py-1 border border-zinc-200 dark:border-zinc-700 rounded disabled:opacity-50"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="หน้าถัดไป"
              disabled={page === totalPages}
              onClick={() => setPage(page + 1)}
              className="px-3 py-1 border border-zinc-200 dark:border-zinc-700 rounded disabled:opacity-50"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function OrderItems({ order }: { order: ReportOrder }) {
  return (
    <div className="space-y-3">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-zinc-500 dark:text-zinc-400">
            <th className="p-2 font-medium">ชนิดเหล็ก</th>
            <th className="p-2 font-medium">ขนาด</th>
            <th className="p-2 font-medium text-right">จำนวนชิ้น</th>
            <th className="p-2 font-medium text-right">น้ำหนัก (กก.)</th>
            <th className="p-2 font-medium text-right">ราคา (บาท)</th>
            <th className="p-2 font-medium text-right">รวม (บาท)</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id}>
              <td className="p-2">
                {item.steelType}
                {item.isServices && (
                  <span className="text-zinc-500"> (บริการ)</span>
                )}
              </td>
              <td className="p-2 whitespace-nowrap">{formatSize(item)}</td>
              <td className="p-2 text-right tabular-nums">
                {decimal(item.amount)}
              </td>
              <td className="p-2 text-right tabular-nums">
                {item.weight ? decimal(item.weight) : "-"}
              </td>
              <td className="p-2 text-right tabular-nums whitespace-nowrap">
                {money(item.unitPrice)} / {item.isPerAmount ? "ชิ้น" : "กก."}
              </td>
              <td className="p-2 text-right tabular-nums">
                {money(item.total)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link
        href={`/job-order-detail/${order.id}`}
        className="inline-flex items-center gap-1 text-sm text-blue-600 dark:text-blue-400 hover:underline"
      >
        เปิดหน้าออเดอร์ <ExternalLink size={14} />
      </Link>
    </div>
  );
}

function CustomerPicker({
  selected,
  onSelect,
}: {
  selected: Customer | null;
  onSelect: (customer: Customer | null) => void;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const debouncedSearch = useDebounce(search.trim(), 300);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const params = new URLSearchParams({
      mode: "select",
      pageSize: "50",
      search: debouncedSearch,
    });

    (async () => {
      try {
        const res = await fetch(`/api/customer?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
        const json = await res.json();
        setCustomers(json.data);
        setFailed(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setFailed(true);
      }
    })();

    return () => controller.abort();
  }, [open, debouncedSearch]);

  if (selected) {
    return (
      <div className="flex w-full lg:w-96 items-center justify-between gap-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20 px-3 py-2">
        <span className="font-semibold truncate" title={selected.name}>
          {selected.name}
        </span>
        <button
          type="button"
          aria-label="เปลี่ยนลูกค้า"
          title="เปลี่ยนลูกค้า"
          onClick={() => {
            onSelect(null);
            setSearch("");
          }}
        >
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div
      className="relative w-full lg:w-96"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <Search
        size={18}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400"
      />
      <input
        type="text"
        aria-label="ค้นหาลูกค้า"
        placeholder="ค้นหาชื่อลูกค้า, เบอร์โทร..."
        value={search}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setSearch(e.target.value);
          setOpen(true);
        }}
        className={`${FIELD} w-full pl-10`}
      />
      {open && (
        <div
          tabIndex={-1}
          className="absolute z-20 mt-1 w-full max-h-72 overflow-y-auto rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg"
        >
          {failed ? (
            <p className="p-3 text-sm text-red-500">โหลดรายชื่อลูกค้าไม่สำเร็จ</p>
          ) : !customers ? (
            <p className="p-3 text-sm text-zinc-500">กำลังโหลด...</p>
          ) : customers.length === 0 ? (
            <p className="p-3 text-sm text-zinc-500">ไม่พบลูกค้า</p>
          ) : (
            customers.map((customer) => (
              <button
                key={customer.id}
                type="button"
                onClick={() => {
                  onSelect(customer);
                  setOpen(false);
                }}
                className="block w-full px-3 py-2 text-left text-sm hover:bg-blue-50 dark:hover:bg-blue-900/20 focus:bg-blue-50 dark:focus:bg-blue-900/20 focus:outline-none"
              >
                <span className="block font-medium">{customer.name}</span>
                {customer.tel && (
                  <span className="block text-xs text-zinc-500">
                    {customer.tel}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex self-start rounded-lg border border-zinc-200 dark:border-zinc-700 p-1"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`px-3 py-1 rounded-md text-sm whitespace-nowrap transition-colors ${
            value === option.value
              ? "bg-blue-600 text-white"
              : "text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${CARD} p-12 text-center text-zinc-500`}>{children}</div>
  );
}
