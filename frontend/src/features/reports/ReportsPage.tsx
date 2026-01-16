import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { Calendar, TrendingUp, Briefcase, Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse } from "@/lib/api-client";

interface TimeByProject {
  project_id: number;
  project_name: string;
  project_key: string;
  total_hours: number;
  billable_hours: number;
  billable_amount: number;
  entry_count: number;
}

interface TimeByUser {
  user_id: number;
  user_name: string;
  email: string;
  total_hours: number;
  billable_hours: number;
  billable_amount: number;
  entry_count: number;
}

interface BillableSummary {
  total_hours: number;
  billable_hours: number;
  non_billable_hours: number;
  billable_amount: number;
  billable_percentage: number;
}

interface TimeTrend {
  period: string;
  total_hours: number;
  billable_hours: number;
}

interface ApprovalMetrics {
  total_timesheets: number;
  draft: number;
  submitted: number;
  approved: number;
  rejected: number;
  approval_rate: number;
}

type DateRangePreset = "7d" | "30d" | "thisMonth" | "lastMonth" | "90d";

function getDateRange(preset: DateRangePreset) {
  const today = new Date();
  switch (preset) {
    case "7d":
      return { start: subDays(today, 7), end: today };
    case "30d":
      return { start: subDays(today, 30), end: today };
    case "thisMonth":
      return { start: startOfMonth(today), end: today };
    case "lastMonth":
      const lastMonth = subDays(startOfMonth(today), 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    case "90d":
      return { start: subDays(today, 90), end: today };
  }
}

export default function ReportsPage() {
  const [dateRange, setDateRange] = useState<DateRangePreset>("30d");
  const { start, end } = getDateRange(dateRange);
  const startDate = format(start, "yyyy-MM-dd");
  const endDate = format(end, "yyyy-MM-dd");

  const { data: billableSummary, isLoading: loadingSummary } = useQuery({
    queryKey: ["reports", "billable-summary", startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<BillableSummary>>(
        `/reports/billable-summary/?start_date=${startDate}&end_date=${endDate}`
      );
      return response.data.data;
    },
  });

  const { data: timeByProject, isLoading: loadingProjects } = useQuery({
    queryKey: ["reports", "time-by-project", startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TimeByProject[]>>(
        `/reports/time-by-project/?start_date=${startDate}&end_date=${endDate}`
      );
      return response.data.data;
    },
  });

  const { data: timeByUser, isLoading: loadingUsers } = useQuery({
    queryKey: ["reports", "time-by-user", startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TimeByUser[]>>(
        `/reports/time-by-user/?start_date=${startDate}&end_date=${endDate}`
      );
      return response.data.data;
    },
  });

  const { data: timeTrend, isLoading: loadingTrend } = useQuery({
    queryKey: ["reports", "time-trend", startDate, endDate],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TimeTrend[]>>(
        `/reports/time-trend/?start_date=${startDate}&end_date=${endDate}&group_by=day`
      );
      return response.data.data;
    },
  });

  const { data: approvalMetrics, isLoading: loadingApproval } = useQuery({
    queryKey: ["reports", "approval-metrics"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<ApprovalMetrics>>(
        "/reports/approval-metrics/"
      );
      return response.data.data;
    },
  });

  const billableChartData = billableSummary
    ? [
        { name: "Billable", value: billableSummary.billable_hours, color: "#22c55e" },
        { name: "Non-Billable", value: billableSummary.non_billable_hours, color: "#94a3b8" },
      ]
    : [];

  const approvalChartData = approvalMetrics
    ? [
        { name: "Draft", value: approvalMetrics.draft, color: "#94a3b8" },
        { name: "Submitted", value: approvalMetrics.submitted, color: "#f59e0b" },
        { name: "Approved", value: approvalMetrics.approved, color: "#22c55e" },
        { name: "Rejected", value: approvalMetrics.rejected, color: "#ef4444" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Reports & Analytics</h1>
          <p className="text-muted-foreground">
            Track time, billing, and team performance
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={dateRange} onValueChange={(v) => setDateRange(v as DateRangePreset)}>
            <SelectTrigger className="w-[180px]">
              <Calendar className="mr-2 h-4 w-4" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="thisMonth">This month</SelectItem>
              <SelectItem value="lastMonth">Last month</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loadingSummary ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">
                {billableSummary?.total_hours.toFixed(1) || "0"}h
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Billable Hours</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loadingSummary ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <>
                <div className="text-2xl font-bold">
                  {billableSummary?.billable_hours.toFixed(1) || "0"}h
                </div>
                <p className="text-xs text-muted-foreground">
                  {billableSummary?.billable_percentage || 0}% of total
                </p>
              </>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Billable Amount</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loadingSummary ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">
                ${billableSummary?.billable_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Projects</CardTitle>
            <Briefcase className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {loadingProjects ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{timeByProject?.length || 0}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="projects">By Project</TabsTrigger>
          <TabsTrigger value="team">By Team Member</TabsTrigger>
          <TabsTrigger value="approvals">Approvals</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Hours Trend</CardTitle>
                <CardDescription>Daily hours logged over time</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px]">
                {loadingTrend ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={timeTrend}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="period"
                        tickFormatter={(v) => format(new Date(v), "MMM d")}
                        fontSize={12}
                      />
                      <YAxis fontSize={12} />
                      <Tooltip
                        labelFormatter={(v) => format(new Date(v), "MMM d, yyyy")}
                        formatter={(value: number) => [`${value.toFixed(1)}h`, ""]}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="total_hours"
                        name="Total"
                        stroke="#6366f1"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="billable_hours"
                        name="Billable"
                        stroke="#22c55e"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Billable vs Non-Billable</CardTitle>
                <CardDescription>Hours distribution</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px]">
                {loadingSummary ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={billableChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value.toFixed(1)}h`}
                      >
                        {billableChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value: number) => `${value.toFixed(1)}h`} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="projects" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Hours by Project</CardTitle>
              <CardDescription>Time distribution across projects</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              {loadingProjects ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeByProject?.slice(0, 10)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" fontSize={12} />
                    <YAxis
                      dataKey="project_key"
                      type="category"
                      width={100}
                      fontSize={12}
                    />
                    <Tooltip formatter={(value: number) => `${value.toFixed(1)}h`} />
                    <Legend />
                    <Bar dataKey="billable_hours" name="Billable" fill="#22c55e" />
                    <Bar
                      dataKey="total_hours"
                      name="Total"
                      fill="#6366f1"
                      opacity={0.5}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Project Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 text-left font-medium">Project</th>
                      <th className="py-2 text-right font-medium">Total Hours</th>
                      <th className="py-2 text-right font-medium">Billable Hours</th>
                      <th className="py-2 text-right font-medium">Billable Amount</th>
                      <th className="py-2 text-right font-medium">Entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeByProject?.map((project) => (
                      <tr key={project.project_id} className="border-b">
                        <td className="py-2">
                          <span className="font-medium">{project.project_key}</span>
                          <span className="ml-2 text-muted-foreground">
                            {project.project_name}
                          </span>
                        </td>
                        <td className="py-2 text-right">{project.total_hours.toFixed(1)}h</td>
                        <td className="py-2 text-right">{project.billable_hours.toFixed(1)}h</td>
                        <td className="py-2 text-right">
                          ${project.billable_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 text-right">{project.entry_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Hours by Team Member</CardTitle>
              <CardDescription>Time distribution across team</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px]">
              {loadingUsers ? (
                <Skeleton className="h-full w-full" />
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeByUser?.slice(0, 10)} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" fontSize={12} />
                    <YAxis
                      dataKey="user_name"
                      type="category"
                      width={120}
                      fontSize={12}
                    />
                    <Tooltip formatter={(value: number) => `${value.toFixed(1)}h`} />
                    <Legend />
                    <Bar dataKey="billable_hours" name="Billable" fill="#22c55e" />
                    <Bar
                      dataKey="total_hours"
                      name="Total"
                      fill="#6366f1"
                      opacity={0.5}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Team Member Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="py-2 text-left font-medium">Team Member</th>
                      <th className="py-2 text-right font-medium">Total Hours</th>
                      <th className="py-2 text-right font-medium">Billable Hours</th>
                      <th className="py-2 text-right font-medium">Billable Amount</th>
                      <th className="py-2 text-right font-medium">Entries</th>
                    </tr>
                  </thead>
                  <tbody>
                    {timeByUser?.map((user) => (
                      <tr key={user.user_id} className="border-b">
                        <td className="py-2">
                          <span className="font-medium">{user.user_name}</span>
                          <span className="ml-2 text-muted-foreground text-xs">
                            {user.email}
                          </span>
                        </td>
                        <td className="py-2 text-right">{user.total_hours.toFixed(1)}h</td>
                        <td className="py-2 text-right">{user.billable_hours.toFixed(1)}h</td>
                        <td className="py-2 text-right">
                          ${user.billable_amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                        <td className="py-2 text-right">{user.entry_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="approvals" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Timesheet Status</CardTitle>
                <CardDescription>Distribution of timesheet statuses</CardDescription>
              </CardHeader>
              <CardContent className="h-[300px]">
                {loadingApproval ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={approvalChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, value }) => `${name}: ${value}`}
                      >
                        {approvalChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Approval Metrics</CardTitle>
                <CardDescription>Overall approval statistics</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingApproval ? (
                  <div className="space-y-4">
                    {[1, 2, 3, 4].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between rounded-lg bg-muted p-4">
                      <span className="text-sm font-medium">Total Timesheets</span>
                      <span className="text-2xl font-bold">
                        {approvalMetrics?.total_timesheets || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg bg-muted p-4">
                      <span className="text-sm font-medium">Approval Rate</span>
                      <span className="text-2xl font-bold text-green-600">
                        {approvalMetrics?.approval_rate || 0}%
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="rounded-lg border p-4">
                        <p className="text-sm text-muted-foreground">Pending</p>
                        <p className="text-xl font-bold text-amber-600">
                          {approvalMetrics?.submitted || 0}
                        </p>
                      </div>
                      <div className="rounded-lg border p-4">
                        <p className="text-sm text-muted-foreground">Rejected</p>
                        <p className="text-xl font-bold text-red-600">
                          {approvalMetrics?.rejected || 0}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
