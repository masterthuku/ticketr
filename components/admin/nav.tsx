"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  History,
  LayoutDashboard,
  LifeBuoy,
  ReceiptText,
  RotateCcw,
  Settings,
  ShieldCheck,
  Tag,
  Ticket,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const links = [
  ["/admin", "Overview", LayoutDashboard],
  ["/admin/events", "Events", CalendarDays],
  ["/admin/orders", "Orders", ReceiptText],
  ["/admin/customers", "Customers", Users],
  ["/admin/refunds", "Refunds", RotateCcw],
  ["/admin/promos", "Promo codes", Tag],
  ["/admin/staff", "Staff", ShieldCheck],
  ["/admin/support", "Support", LifeBuoy],
  ["/admin/reports", "Reports", BarChart3],
  ["/admin/tickets", "Tickets", Ticket],
["/admin/payments", "Payments", CreditCard],
  ["/admin/audit", "Audit log", History],
  ["/admin/settings", "Settings", Settings],
] as const;

export function AdminNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Admin"
      className="flex gap-1 overflow-x-auto p-3 md:flex-col"
    >
      {links.map(([href, label, Icon]) => {
        const active =
          href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-white text-[#2b1220]"
                : "text-white/75 hover:bg-white/10 hover:text-white",
            )}
          >
            <Icon aria-hidden className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
