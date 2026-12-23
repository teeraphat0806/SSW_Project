// src/app/api/report/customer-orders/route.ts
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/permissions";

// API นี้ใช้ดึงใบ PO ทั้งหมดของลูกค้า 1 ราย พร้อมรายการเหล็ก ตามช่วงวันที่ (อ่านอย่างเดียว)
// UI: src/app/customer-report/CustomerReportClient.tsx
// GET ?customerId=1&from=YYYY-MM-DD&to=YYYY-MM-DD (ไม่ส่ง from/to = ดูทั้งหมด)

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// แปลงวันที่เป็นเวลาไทย คืน null ถ้ารูปแบบไม่ถูกต้อง
function parseThaiDate(value: string, time: string): Date | null {
  if (!DATE_PATTERN.test(value)) return null;
  const date = new Date(`${value}T${time}+07:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(["superadmin", "supervisor", "clerk"]);
  if ("response" in authResult) return authResult.response;

  const { searchParams } = req.nextUrl;
  const customerId = Number(searchParams.get("customerId"));
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!Number.isInteger(customerId) || customerId <= 0) {
    return NextResponse.json({ error: "กรุณาเลือกลูกค้า" }, { status: 400 });
  }

  const createdAt: Prisma.DateTimeFilter = {};
  if (from) {
    const start = parseThaiDate(from, "00:00:00.000");
    if (!start) {
      return NextResponse.json(
        { error: "รูปแบบวันที่เริ่มต้นไม่ถูกต้อง" },
        { status: 400 },
      );
    }
    createdAt.gte = start;
  }
  if (to) {
    const end = parseThaiDate(to, "23:59:59.999");
    if (!end) {
      return NextResponse.json(
        { error: "รูปแบบวันที่สิ้นสุดไม่ถูกต้อง" },
        { status: 400 },
      );
    }
    createdAt.lte = end;
  }
  if (from && to && from > to) {
    return NextResponse.json(
      { error: "วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด" },
      { status: 400 },
    );
  }

  try {
    const orders = await prisma.orderPO.findMany({
      where: {
        customerId,
        status: { not: "canceled" },
        // ไม่มีบิล = ยังเป็นใบเสนอราคา ไม่นับเป็นใบ PO
        billId: { not: null },
        // วันที่ของออเดอร์ที่ผู้ใช้กรอก/แก้ไขได้อยู่ที่ Bill
        ...(from || to ? { bill: { is: { createdAt } } } : {}),
      },
      select: {
        id: true,
        poNumber: true,
        codetoinvoice: true,
        status: true,
        createdAt: true,
        bill: { select: { createdAt: true, grandTotal: true } },
        Product: {
          orderBy: { sequence: "asc" },
          select: {
            id: true,
            steelId: true,
            thickness: true,
            wide: true,
            length: true,
            amount: true,
            unitPrice: true,
            actualWeight: true,
            total: true,
            discount: true,
            isOD: true,
            isServices: true,
            isPerAmount: true,
            SteelType: {
              select: { codeSteel: true, requiresDimensions: true },
            },
          },
        },
      },
    });

    const data = orders
      .map((order) => {
        const items = order.Product.map((p) => {
          const total = p.total ?? 0;
          // ยังไม่ได้ชั่งจริง: ราคาคิดจากน้ำหนักคำนวณ จึงย้อนหาน้ำหนักจากยอดเงินได้
          const estimatedWeight =
            !p.isPerAmount && p.unitPrice > 0 ? total / p.unitPrice : null;

          return {
            id: p.id,
            steelId: p.steelId,
            steelType: p.SteelType.codeSteel,
            hasDimensions: p.SteelType.requiresDimensions,
            thickness: p.thickness,
            width: p.wide,
            length: p.length,
            amount: p.amount,
            unitPrice: p.unitPrice,
            weight: p.actualWeight || estimatedWeight,
            total: total - (p.discount ?? 0),
            isOD: p.isOD,
            isServices: p.isServices,
            isPerAmount: p.isPerAmount,
          };
        });

        return {
          id: order.id,
          poNumber: order.poNumber,
          codetoinvoice: order.codetoinvoice,
          status: order.status,
          date: (order.bill?.createdAt ?? order.createdAt).toISOString(),
          subtotal: items.reduce((sum, item) => sum + item.total, 0),
          grandTotal: order.bill?.grandTotal ?? null,
          items,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

    return NextResponse.json({ data }, { status: 200 });
  } catch (error) {
    console.error("Customer order report error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถดึงข้อมูลรายงานได้" },
      { status: 500 },
    );
  }
}
