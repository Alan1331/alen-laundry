"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string };

export function InternalNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  // "/internal" is the parent of every page, so it only counts as active on its own.
  const isActive = (href: string) => (href === "/internal" ? pathname === href : pathname.startsWith(href));

  return (
    <nav aria-label="Menu portal internal" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1 pb-2">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`press flex min-h-11 items-center whitespace-nowrap rounded-xl px-4 text-sm font-semibold ${
                isActive(item.href) ? "bg-brand text-white" : "text-ink-soft hover:bg-brand-wash"
              }`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
