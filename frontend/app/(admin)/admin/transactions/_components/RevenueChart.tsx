'use client';

import { Loader2, Activity } from 'lucide-react';
import {
    ResponsiveContainer,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    CartesianGrid,
} from 'recharts';

type DailyPoint = {
    date: string;
    revenue: number;
    transactions: number;
    refunds: number;
};

function money(v: number): string {
    if (v == null) return '—';
    return new Intl.NumberFormat('en-KE', {
        style: 'currency',
        currency: 'KES',
        maximumFractionDigits: 0,
    }).format(v);
}

function num(v: number): string {
    return new Intl.NumberFormat('en-KE').format(v);
}

export default function RevenueChart({
    series,
    loading,
}: {
    series: DailyPoint[];
    loading: boolean;
}) {
    if (loading) {
        return (
            <div className="h-44 flex items-center justify-center text-[13px] text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Loading activity…
            </div>
        );
    }
    if (series.length === 0) {
        return (
            <div className="h-44 flex flex-col items-center justify-center text-[13px] text-slate-500">
                <Activity className="w-5 h-5 text-slate-300 mb-1" />
                No transactions in this period.
            </div>
        );
    }
    const data = series.map((p) => ({
        ...p,
        shortDate: p.date.length >= 10 ? p.date.slice(5) : p.date,
    }));
    return (
        <div>
            <div className="flex flex-wrap items-center gap-3 mb-2">
                <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
                    <span className="w-2 h-2 rounded-sm bg-[#172554]" />
                    Revenue
                </span>
                <span className="inline-flex items-center gap-1 text-[12px] text-slate-600">
                    <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                    Transactions
                </span>
            </div>
            <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={data}
                        margin={{ top: 4, right: 4, left: -14, bottom: 0 }}
                        barGap={2}
                        barCategoryGap="15%"
                    >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                        <XAxis
                            dataKey="shortDate"
                            stroke="#94a3b8"
                            fontSize={11}
                            tickLine={false}
                            interval="preserveStartEnd"
                            minTickGap={16}
                        />
                        <YAxis
                            yAxisId="left"
                            stroke="#172554"
                            fontSize={11}
                            tickLine={false}
                            width={40}
                            tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            stroke="#10b981"
                            fontSize={11}
                            tickLine={false}
                            width={36}
                        />
                        <Tooltip
                            cursor={{ fill: 'rgba(23, 37, 84, 0.06)' }}
                            contentStyle={{ fontSize: 12, borderRadius: 4, border: '1px solid #e2e8f0' }}
                            formatter={(v: unknown, name: unknown) =>
                                name === 'Revenue' ? [money(Number(v)), 'Revenue'] : [num(Number(v)), String(name)]
                            }
                        />
                        <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#172554" radius={[2, 2, 0, 0]} />
                        <Bar
                            yAxisId="right"
                            dataKey="transactions"
                            name="Transactions"
                            fill="#10b981"
                            radius={[2, 2, 0, 0]}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}