import type { Db } from "mongodb";
import { daysIn, dayStart, periodEnd, previousPeriod, type Period } from "@/lib/period";
import type { Service } from "@/lib/pricing";
import type { OrderStatus } from "@/lib/status";
import type { SessionUser } from "./auth";
import type { ExpenseDoc } from "./expenses";
import type { OrderDoc } from "./orders";

const TIME_ZONE = "Asia/Jakarta";
const DAY_FORMAT = "%Y-%m-%d";

/**
 * Money and counts for one period. Cancelled orders are never in the money or the order count.
 *  - omzet: total of orders created in the period
 *  - paid (terbayar): total of orders whose payment was recorded in the period
 *  - unpaid (belum dibayar): total of orders created in the period that are still unpaid
 *  - cashProfit (laba kas): paid minus expenses
 */
export type Totals = {
  orders: number;
  online: number;
  offline: number;
  cancelled: number;
  omzet: number;
  paid: number;
  unpaid: number;
  expenses: number;
  cashProfit: number;
};

export type DayRow = { date: string; orders: number; omzet: number; paid: number; expenses: number };

export type Summary = {
  period: Period;
  totals: Totals;
  perDay: DayRow[];
  byService: { service: Service; orders: number; omzet: number }[];
  bySource: { source: "online" | "offline"; orders: number; omzet: number }[];
  byStatus: { status: OrderStatus; orders: number }[];
};

export type Dashboard =
  | { ok: true; current: Summary; previous: Summary }
  | { ok: false; error: "forbidden"; message: string };

type Money = { _id: string; orders: number; total: number };

async function summarize(db: Db, period: Period): Promise<Summary> {
  const start = dayStart(period.from);
  const end = periodEnd(period);
  const live = { status: { $ne: "dibatalkan" } };
  const day = (field: string) => ({ $dateToString: { format: DAY_FORMAT, date: field, timezone: TIME_ZONE } });

  const [created] = await db
    .collection<OrderDoc>("orders")
    .aggregate<{
      perDay: Money[];
      bySource: Money[];
      byService: Money[];
      byStatus: { _id: OrderStatus; orders: number }[];
      unpaid: { total: number }[];
    }>([
      { $match: { createdAt: { $gte: start, $lt: end } } },
      {
        $facet: {
          perDay: [{ $match: live }, { $group: { _id: day("$createdAt"), orders: { $sum: 1 }, total: { $sum: "$total" } } }],
          bySource: [{ $match: live }, { $group: { _id: "$source", orders: { $sum: 1 }, total: { $sum: "$total" } } }],
          byService: [{ $match: live }, { $group: { _id: "$service", orders: { $sum: 1 }, total: { $sum: "$total" } } }],
          byStatus: [{ $group: { _id: "$status", orders: { $sum: 1 } } }],
          unpaid: [{ $match: { ...live, paid: false } }, { $group: { _id: null, total: { $sum: "$total" } } }],
        },
      },
    ])
    .toArray();

  const payments = await db
    .collection<OrderDoc>("orders")
    .aggregate<{ _id: string; total: number }>([
      { $match: { ...live, paid: true, paidAt: { $gte: start, $lt: end } } },
      { $group: { _id: day("$paidAt"), total: { $sum: "$total" } } },
    ])
    .toArray();

  const spending = await db
    .collection<ExpenseDoc>("expenses")
    .aggregate<{ _id: string; total: number }>([
      { $match: { date: { $gte: period.from, $lte: period.to }, voidedAt: { $exists: false } } },
      { $group: { _id: "$date", total: { $sum: "$amount" } } },
    ])
    .toArray();

  const ordersByDay = new Map(created.perDay.map((row) => [row._id, row]));
  const paidByDay = new Map(payments.map((row) => [row._id, row.total]));
  const spentByDay = new Map(spending.map((row) => [row._id, row.total]));

  const perDay = daysIn(period).map((date) => ({
    date,
    orders: ordersByDay.get(date)?.orders ?? 0,
    omzet: ordersByDay.get(date)?.total ?? 0,
    paid: paidByDay.get(date) ?? 0,
    expenses: spentByDay.get(date) ?? 0,
  }));

  const sum = (pick: (row: DayRow) => number) => perDay.reduce((total, row) => total + pick(row), 0);
  const sourceOrders = (source: string) => created.bySource.find((row) => row._id === source)?.orders ?? 0;
  const paid = sum((row) => row.paid);
  const expenses = sum((row) => row.expenses);

  return {
    period,
    totals: {
      orders: sum((row) => row.orders),
      online: sourceOrders("online"),
      offline: sourceOrders("offline"),
      cancelled: created.byStatus.find((row) => row._id === "dibatalkan")?.orders ?? 0,
      omzet: sum((row) => row.omzet),
      paid,
      unpaid: created.unpaid[0]?.total ?? 0,
      expenses,
      cashProfit: paid - expenses,
    },
    perDay,
    byService: created.byService
      .map((row) => ({ service: row._id as Service, orders: row.orders, omzet: row.total }))
      .sort((a, b) => b.omzet - a.omzet),
    bySource: created.bySource.map((row) => ({ source: row._id as "online" | "offline", orders: row.orders, omzet: row.total })),
    byStatus: created.byStatus.map((row) => ({ status: row._id, orders: row.orders })).sort((a, b) => b.orders - a.orders),
  };
}

/** The dashboard for a period and the same-length period before it. Admin only. */
export async function getDashboard(db: Db, actor: SessionUser, period: Period): Promise<Dashboard> {
  if (actor.role !== "admin") {
    return { ok: false, error: "forbidden", message: "Hanya admin yang boleh melihat dasbor." };
  }
  const [current, previous] = await Promise.all([summarize(db, period), summarize(db, previousPeriod(period))]);
  return { ok: true, current, previous };
}
