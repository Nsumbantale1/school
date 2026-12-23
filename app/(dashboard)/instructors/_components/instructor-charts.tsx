"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

const config = {
  count: { label: "Instructors", color: "#1f7a4d" },
} satisfies ChartConfig;

export function InstructorCharts({
  rank,
  trade,
  appointment,
  specialization,
  status,
}: {
  rank: { value: string; count: number }[];
  trade: { value: string; count: number }[];
  appointment: { value: string; count: number }[];
  specialization: { value: string; count: number }[];
  status: { value: string; count: number }[];
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Distribution title="By rank" data={rank} />
      <Distribution title="By trade" data={trade.slice(0, 8)} />
      <Distribution title="By appointment" data={appointment.slice(0, 8)} />
      <Distribution title="By specialization" data={specialization.slice(0, 8)} />
      <Distribution title="By status" data={status} />
    </div>
  );
}

function Distribution({ title, data }: { title: string; data: { value: string; count: number }[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No instructor records.</p>
        ) : (
          <ChartContainer config={config} className="h-56 w-full">
            <BarChart data={data} layout="vertical" margin={{ left: 8, right: 8 }}>
              <CartesianGrid horizontal={false} />
              <XAxis type="number" allowDecimals={false} />
              <YAxis type="category" dataKey="value" width={110} tick={{ fontSize: 11 }} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={4} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
