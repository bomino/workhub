import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Calendar, ChevronLeft, ChevronRight, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { formatDate, formatHours, toApiDate } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth";

interface Timesheet {
  id: string;
  week_start: string;
  status: "draft" | "submitted" | "approved" | "rejected";
  total_hours: number;
  billable_hours: number;
  submitted_at: string | null;
  approved_at: string | null;
  approved_by: {
    id: string;
    first_name: string;
    last_name: string;
  } | null;
  user: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  };
}

const statusColors: Record<string, "default" | "secondary" | "destructive" | "success" | "warning"> = {
  draft: "secondary",
  submitted: "warning",
  approved: "success",
  rejected: "destructive",
};

function TimesheetsSkeleton() {
  return (
    <div className="space-y-4">
      {[...Array(3)].map((_, i) => (
        <Skeleton key={i} className="h-20 w-full" />
      ))}
    </div>
  );
}

export default function TimesheetsPage() {
  const user = useAuthStore((state) => state.user);
  const [tab, setTab] = useState<"my" | "pending">("my");
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const { data: myTimesheets, isLoading: myLoading } = useQuery({
    queryKey: ["timesheets", "my", currentMonth.toISOString()],
    queryFn: async () => {
      const monthEnd = new Date(
        currentMonth.getFullYear(),
        currentMonth.getMonth() + 1,
        0
      );
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Timesheet>>
      >("/timesheets/", {
        params: {
          week_start_from: toApiDate(currentMonth),
          week_start_to: toApiDate(monthEnd),
        },
      });
      return response.data.data.results;
    },
  });

  const { data: pendingTimesheets, isLoading: pendingLoading } = useQuery({
    queryKey: ["timesheets", "pending"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Timesheet>>
      >("/timesheets/pending-approval/");
      return response.data.data.results;
    },
    enabled: user?.role === "manager" || user?.role === "admin",
  });

  const { data: currentTimesheet } = useQuery({
    queryKey: ["timesheets", "current"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Timesheet>>(
        "/timesheets/current/"
      );
      return response.data.data;
    },
  });

  const handlePreviousMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)
    );
  };

  const handleNextMonth = () => {
    setCurrentMonth(
      new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)
    );
  };

  const canApprovTimesheets = user?.role === "manager" || user?.role === "admin";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Timesheets</h1>
          <p className="text-muted-foreground">
            Submit and track weekly timesheets
          </p>
        </div>
      </div>

      {currentTimesheet && (
        <Card className="border-primary">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Current Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  Week of {formatDate(currentTimesheet.week_start)}
                </p>
                <div className="mt-1 flex items-center gap-4">
                  <span className="text-2xl font-bold">
                    {formatHours(currentTimesheet.total_hours)}
                  </span>
                  <Badge variant={statusColors[currentTimesheet.status]}>
                    {currentTimesheet.status}
                  </Badge>
                </div>
              </div>
              <Link to={`/timesheets/${currentTimesheet.id}`}>
                <Button>
                  {currentTimesheet.status === "draft" ? "Edit" : "View"}
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as "my" | "pending")}>
        <TabsList>
          <TabsTrigger value="my">My Timesheets</TabsTrigger>
          {canApprovTimesheets && (
            <TabsTrigger value="pending">
              Pending Approval
              {pendingTimesheets && pendingTimesheets.length > 0 && (
                <Badge variant="destructive" className="ml-2">
                  {pendingTimesheets.length}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="my" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="icon" onClick={handlePreviousMonth}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm font-medium">
                {currentMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <Button variant="outline" size="icon" onClick={handleNextMonth}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {myLoading ? (
            <TimesheetsSkeleton />
          ) : myTimesheets && myTimesheets.length > 0 ? (
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Week</TableHead>
                      <TableHead>Hours</TableHead>
                      <TableHead>Billable</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {myTimesheets.map((timesheet) => (
                      <TableRow key={timesheet.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                            {formatDate(timesheet.week_start)}
                          </div>
                        </TableCell>
                        <TableCell>{formatHours(timesheet.total_hours)}</TableCell>
                        <TableCell>
                          {formatHours(timesheet.billable_hours)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusColors[timesheet.status]}>
                            {timesheet.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {timesheet.submitted_at
                            ? formatDate(timesheet.submitted_at)
                            : "-"}
                        </TableCell>
                        <TableCell>
                          <Link to={`/timesheets/${timesheet.id}`}>
                            <Button variant="ghost" size="sm">
                              View
                            </Button>
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : (
            <Card className="py-12">
              <CardContent className="text-center">
                <FileSpreadsheet className="mx-auto h-12 w-12 text-muted-foreground" />
                <h3 className="mt-4 text-lg font-semibold">No timesheets</h3>
                <p className="mt-2 text-muted-foreground">
                  No timesheets for this month
                </p>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {canApprovTimesheets && (
          <TabsContent value="pending" className="mt-4">
            {pendingLoading ? (
              <TimesheetsSkeleton />
            ) : pendingTimesheets && pendingTimesheets.length > 0 ? (
              <Card>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Week</TableHead>
                        <TableHead>Hours</TableHead>
                        <TableHead>Billable</TableHead>
                        <TableHead>Submitted</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pendingTimesheets.map((timesheet) => (
                        <TableRow key={timesheet.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium">
                                {timesheet.user.first_name}{" "}
                                {timesheet.user.last_name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {timesheet.user.email}
                              </p>
                            </div>
                          </TableCell>
                          <TableCell>
                            {formatDate(timesheet.week_start)}
                          </TableCell>
                          <TableCell>
                            {formatHours(timesheet.total_hours)}
                          </TableCell>
                          <TableCell>
                            {formatHours(timesheet.billable_hours)}
                          </TableCell>
                          <TableCell>
                            {timesheet.submitted_at
                              ? formatDate(timesheet.submitted_at)
                              : "-"}
                          </TableCell>
                          <TableCell>
                            <Link to={`/timesheets/${timesheet.id}`}>
                              <Button variant="outline" size="sm">
                                Review
                              </Button>
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            ) : (
              <Card className="py-12">
                <CardContent className="text-center">
                  <FileSpreadsheet className="mx-auto h-12 w-12 text-muted-foreground" />
                  <h3 className="mt-4 text-lg font-semibold">All caught up!</h3>
                  <p className="mt-2 text-muted-foreground">
                    No timesheets pending approval
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
