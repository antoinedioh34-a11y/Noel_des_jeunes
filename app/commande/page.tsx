import OrderStatus from "@/components/order-status";
import { Suspense } from "react";

export default function OrderPage() {
  return <Suspense fallback={<main className="site-bg min-h-screen" />}><OrderStatus /></Suspense>;
}
