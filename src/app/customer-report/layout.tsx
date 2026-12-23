// src/app/customer-report/layout.tsx
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import Layout from "@/components/Layout";
import { authOptions } from "@/lib/auth";

export const metadata = {
  title: "รายงานการสั่งซื้อของลูกค้า | SSW Steel Center",
};

const ALLOWED_ROLES = ["superadmin", "supervisor", "clerk"];

export default async function CustomerReportLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // หน้านี้ไม่ได้อยู่ใน middleware จึงตรวจสิทธิ์ที่นี่
  const session = await getServerSession(authOptions);
  if (!ALLOWED_ROLES.includes(session?.user?.role ?? "")) {
    redirect("/notFound");
  }

  return (
    <Layout>
      {/* pt-16 เผื่อความสูงของ MenuBar ที่ fixed อยู่ด้านบนบนมือถือ */}
      <div className="bg-muted min-h-screen pt-16 md:pt-0 md:pl-20">
        {children}
      </div>
    </Layout>
  );
}
