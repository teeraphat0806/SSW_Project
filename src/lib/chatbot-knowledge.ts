export interface KnowledgeItem {
  pattern: RegExp;
  tables: string[];
  examples: string[];
}

export const KNOWLEDGE_BASE: KnowledgeItem[] = [
  {
    pattern: /ยอดขาย|รายได้|ขายได้|ขายออเดอร์|ยอดรวม|รวมยอด|ซื้อเยอะ|ซื้อมาก/i,
    tables: ["Bill", "Customer", "OrderPO"],
    examples: [
      `SELECT SUM("grandTotal") as "total_sales" FROM "Bill" WHERE "deliveryDate" = '2024-01-15'`,
      `SELECT SUM("grandTotal") as "total_sales" FROM "Bill" WHERE "deliveryDate" >= '2024-01-01' AND "deliveryDate" < '2024-02-01'`,
      `SELECT SUM("grandTotal") as "total_sales" FROM "Bill" WHERE EXTRACT(YEAR FROM "dateReceive") = 2026`,
      `SELECT c."name", SUM(b."grandTotal") as "total_sales" FROM "Customer" c JOIN "Bill" b ON c."id" = b."customerId" WHERE EXTRACT(YEAR FROM b."dateReceive") = 2026 GROUP BY c."name" ORDER BY "total_sales" DESC LIMIT 1`,
      `SELECT c."name", SUM(b."grandTotal") as "total" FROM "Customer" c JOIN "Bill" b ON c."id" = b."customerId" GROUP BY c."name" ORDER BY "total" DESC`,
    ],
  },
  {
    pattern: /ลูกค้า|เจ้าไหน|บริษัท|คัสเตอเมอร์|ซื้อเยอะ|ซื้อมาก/i,
    tables: ["Customer", "Bill"],
    examples: [
      `SELECT * FROM "Customer" WHERE "name" ILIKE '%ธนาวรรณ%'`,
      `SELECT c."name", c."tel", c."address" FROM "Customer" c JOIN "Bill" b ON c."id" = b."customerId" WHERE b."codeCustomer" ILIKE '%C001%'`,
      `SELECT c."name", SUM(b."grandTotal") as "total_sales" FROM "Customer" c JOIN "Bill" b ON c."id" = b."customerId" GROUP BY c."name" ORDER BY "total_sales" DESC LIMIT 10`,
      `SELECT c."name", SUM(b."grandTotal") as "total_sales" FROM "Customer" c JOIN "Bill" b ON c."id" = b."customerId" WHERE EXTRACT(YEAR FROM b."dateReceive") = 2026 GROUP BY c."name" ORDER BY "total_sales" DESC LIMIT 1`,
    ],
  },
  {
    pattern: /พนักงาน|สตาฟ|เงินเดือน|รายได้อื่น|ตำแหน่ง/i,
    tables: ["Staff", "User", "JobPosition", "StaffIncome", "StaffSalary"],
    examples: [
      `SELECT u."name", jp."name" as "position", s."currentSalary" FROM "Staff" s JOIN "User" u ON s."userId" = u."id" LEFT JOIN "JobPosition" jp ON s."positionId" = jp."id"`,
      `SELECT u."name", jp."name" as "position", s."currentSalary", s."code" FROM "Staff" s JOIN "User" u ON s."userId" = u."id" LEFT JOIN "JobPosition" jp ON s."positionId" = jp."id" WHERE u."name" ILIKE '%ชื่อ%'`,
      `SELECT u."name", SUM(si."amount") as "total_income" FROM "Staff" s JOIN "User" u ON s."userId" = u."id" JOIN "StaffIncome" si ON s."id" = si."staffId" GROUP BY u."name"`,
      `SELECT jp."name" as "position", COUNT(s."id") as "staff_count", AVG(s."currentSalary") as "avg_salary" FROM "Staff" s LEFT JOIN "JobPosition" jp ON s."positionId" = jp."id" GROUP BY jp."name"`,
    ],
  },
  {
    pattern: /ออเดอร์|PO|ใบสั่ง/i,
    tables: ["OrderPO", "Customer", "Product"],
    examples: [
      `SELECT * FROM "OrderPO" WHERE "poNumber" ILIKE '%PO001%'`,
      `SELECT o."poNumber", c."name", o."total" FROM "OrderPO" o JOIN "Customer" c ON o."customerId" = c."id" WHERE DATE(o."createdAt") = '2024-01-15'`,
      `SELECT COUNT(*) as "order_count" FROM "OrderPO" WHERE "status" = 'completed'`,
    ],
  },
  {
    pattern: /ค่าใช้จ่าย|ค่าโดยสาร|เบิก/i,
    tables: ["Expense", "ExpenseCategory"],
    examples: [
      `SELECT SUM("amount") as "total_expense" FROM "Expense" WHERE "expenseDate" >= '2024-01-01' AND "expenseDate" < '2024-02-01'`,
      `SELECT ec."name", SUM(e."amount") as "total" FROM "Expense" e JOIN "ExpenseCategory" ec ON e."categoryId" = ec."id" GROUP BY ec."name"`,
    ],
  },
  {
    pattern: /ใบเสนอราคา|เสนอราคา|quotation|ราคาดีล/i,
    tables: ["Quotation", "Customer", "Staff"],
    examples: [
      `SELECT * FROM "Quotation" WHERE "quotationNo" ILIKE '%QT%'`,
      `SELECT q."quotationNo", c."name" as "customer_name", q."grandTotal" FROM "Quotation" q JOIN "Customer" c ON q."customerId" = c."id" WHERE q."createdAt" >= '2026-01-01'`,
      `SELECT u."name" as "staff_name", COUNT(q."id") as "total_quotations" FROM "Quotation" q JOIN "Staff" s ON q."salesNameId" = s."id" JOIN "User" u ON s."userId" = u."id" GROUP BY u."name"`,
    ],
  },
  {
    pattern: /ใบกำกับภาษี|ใบเสร็จ|ใบแจ้งหนี้|invoice|อินวอยซ์|เลขบิล/i,
    tables: ["Invoice", "OrderPO", "Customer"],
    examples: [
      `SELECT * FROM "Invoice" WHERE "invoiceNo" = 1001`,
      `SELECT i."invoiceNo", c."name" as "customer_name", o."total" FROM "Invoice" i JOIN "OrderPO" o ON i."codetoinvoice" = o."codetoinvoice" JOIN "Customer" c ON o."customerId" = c."id"`,
    ],
  },
  {
    pattern: /สต็อก|สต๊อก|เหล็กเหลือ|จำนวนเหล็ก|stock/i,
    tables: ["SteelStock", "SteelType"],
    examples: [
      `SELECT st."codeSteel", ss."width", ss."length", ss."thickness", ss."quantity" FROM "SteelStock" ss JOIN "SteelType" st ON ss."steeltypeId" = st."id" WHERE ss."quantity" > 0`,
      `SELECT st."codeSteel", SUM(ss."quantity") as "total_quantity" FROM "SteelStock" ss JOIN "SteelType" st ON ss."steeltypeId" = st."id" GROUP BY st."codeSteel"`,
    ],
  },
];
