"use client";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const BRAND = "#ff6a1a";
const GRAY = "#52525b";
const axis = { stroke: "#71717a", fontSize: 11, tickLine: false, axisLine: false } as const;
const tip = { contentStyle: { background: "#1a1a1d", border: "1px solid #27272a", borderRadius: 8, fontSize: 12 }, cursor: { fill: "rgba(255,255,255,.04)" } };

export interface Row { name: string; found: number; opportunities: number; contacted: number }

export function GroupedBars({ data }: { data: Row[] }) {
  if (!data.length) return <p className="py-16 text-center text-sm text-muted">Sem dados ainda.</p>;
  return (
    <ResponsiveContainer width="100%" height={Math.max(220, data.length * 38)}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke="#27272a" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...axis} />
        <YAxis type="category" dataKey="name" width={130} {...axis} />
        <Tooltip {...tip} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="found" name="Encontrados" fill={GRAY} radius={[0, 4, 4, 0]} />
        <Bar dataKey="opportunities" name="Sem site (oportunidades)" fill={BRAND} radius={[0, 4, 4, 0]} />
        <Bar dataKey="contacted" name="Contatados" fill="#f4f4f5" radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PeriodChart({ data }: { data: { day: string; found: number; sent: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ left: -16, right: 8 }}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={BRAND} stopOpacity={0.35} />
            <stop offset="100%" stopColor={BRAND} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#27272a" vertical={false} />
        <XAxis dataKey="day" {...axis} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tip} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Area type="monotone" dataKey="found" name="Descobertos" stroke={BRAND} strokeWidth={2} fill="url(#g)" />
        <Area type="monotone" dataKey="sent" name="Mensagens enviadas" stroke="#f4f4f5" strokeWidth={2} fill="transparent" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
