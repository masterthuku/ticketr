"use client";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function SalesChart({
  data,
}: {
  data: { day: string; total: number }[];
}) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data}>
        <XAxis dataKey="day" fontSize={12} />
        <YAxis fontSize={12} width={70} />
        <Tooltip
          formatter={(v) => `KES ${Number(v).toLocaleString("en-KE")}`}
        />
        <Bar
          dataKey="total"
          name="Sales"
          fill="var(--primary)"
          radius={[6, 6, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
