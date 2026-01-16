import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send, Check, X, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { formatDate, formatHours, getDaysInWeek, isSameDay } from "@/lib/utils";
import { useAuthStore } from "@/lib/auth";
import { useState } from "react";

interface TimeEntry {
  id: string;
  date: string;
  hours: number;
  description: string;
  is_billable: boolean;
  project: { id: string; name: string; key: string };
  task: { id: string; title: string } | null;
}

interface Timesheet {
  id: string;
  week_start: string;
  status: "draft" | "submitted" | "approved" | "rejected";
  total_hours: number;
  billable_hours: number;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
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

function TimesheetDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export default function TimesheetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");

  const { data: timesheet, isLoading: timesheetLoading } = useQuery({
    queryKey: ["timesheet", id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Timesheet>>(
        `/timesheets/${id}/`
      );
      return response.data.data;
    },
  });

  const { data: entries } = useQuery({
    queryKey: ["time-entries", { timesheet: id }],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<TimeEntry>>
      >("/time-entries/", { params: { timesheet: id } });
      return response.data.data.results;
    },
    enabled: !!timesheet,
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/timesheets/${id}/submit/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timesheet", id] });
      queryClient.invalidateQueries({ queryKey: ["timesheets"] });
      toast.success("Timesheet submitted for approval");
    },
    onError: () => {
      toast.error("Failed to submit timesheet");
    },
  });

  const approveMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/timesheets/${id}/approve/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timesheet", id] });
      queryClient.invalidateQueries({ queryKey: ["timesheets"] });
      toast.success("Timesheet approved");
    },
    onError: () => {
      toast.error("Failed to approve timesheet");
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (reason: string) => {
      await apiClient.post(`/timesheets/${id}/reject/`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timesheet", id] });
      queryClient.invalidateQueries({ queryKey: ["timesheets"] });
      setRejectDialogOpen(false);
      toast.success("Timesheet rejected");
    },
    onError: () => {
      toast.error("Failed to reject timesheet");
    },
  });

  const reopenMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/timesheets/${id}/reopen/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timesheet", id] });
      queryClient.invalidateQueries({ queryKey: ["timesheets"] });
      toast.success("Timesheet reopened");
    },
    onError: () => {
      toast.error("Failed to reopen timesheet");
    },
  });

  if (timesheetLoading) {
    return <TimesheetDetailSkeleton />;
  }

  if (!timesheet) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold">Timesheet not found</h2>
        <Link to="/timesheets">
          <Button variant="link">Back to timesheets</Button>
        </Link>
      </div>
    );
  }

  const weekStart = new Date(timesheet.week_start + "T00:00:00");
  const days = getDaysInWeek(weekStart);

  const entriesByDay = days.map((day) => {
    const dayEntries =
      entries?.filter((entry) =>
        isSameDay(new Date(entry.date + "T00:00:00"), day)
      ) || [];
    const totalHours = dayEntries.reduce((sum, e) => sum + e.hours, 0);
    return { day, entries: dayEntries, totalHours };
  });

  const isOwner = user?.id === timesheet.user.id;
  const canApprove =
    (user?.role === "manager" || user?.role === "admin") && !isOwner;
  const canSubmit = isOwner && timesheet.status === "draft";
  const canReopen =
    isOwner &&
    (timesheet.status === "submitted" || timesheet.status === "rejected");

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/timesheets">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">
              Week of {formatDate(timesheet.week_start)}
            </h1>
            <Badge variant={statusColors[timesheet.status]}>
              {timesheet.status}
            </Badge>
          </div>
          {!isOwner && (
            <p className="text-muted-foreground">
              {timesheet.user.first_name} {timesheet.user.last_name} •{" "}
              {timesheet.user.email}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {canSubmit && (
            <Button
              onClick={() => submitMutation.mutate()}
              disabled={submitMutation.isPending}
            >
              <Send className="mr-2 h-4 w-4" />
              Submit
            </Button>
          )}
          {canReopen && (
            <Button
              variant="outline"
              onClick={() => reopenMutation.mutate()}
              disabled={reopenMutation.isPending}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Reopen
            </Button>
          )}
          {canApprove && timesheet.status === "submitted" && (
            <>
              <Button
                variant="outline"
                onClick={() => setRejectDialogOpen(true)}
              >
                <X className="mr-2 h-4 w-4" />
                Reject
              </Button>
              <Button
                onClick={() => approveMutation.mutate()}
                disabled={approveMutation.isPending}
              >
                <Check className="mr-2 h-4 w-4" />
                Approve
              </Button>
            </>
          )}
        </div>
      </div>

      {timesheet.status === "rejected" && timesheet.rejection_reason && (
        <Card className="border-destructive">
          <CardHeader className="pb-2">
            <CardTitle className="text-destructive text-sm">
              Rejection Reason
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{timesheet.rejection_reason}</p>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatHours(timesheet.total_hours)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Billable Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatHours(timesheet.billable_hours)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Submitted
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-medium">
              {timesheet.submitted_at
                ? formatDate(timesheet.submitted_at)
                : "Not submitted"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {timesheet.status === "approved" ? "Approved" : "Approved By"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-medium">
              {timesheet.approved_by
                ? `${timesheet.approved_by.first_name} ${timesheet.approved_by.last_name}`
                : "-"}
            </div>
            {timesheet.approved_at && (
              <p className="text-xs text-muted-foreground">
                {formatDate(timesheet.approved_at)}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Time Entries</CardTitle>
          <CardDescription>
            Breakdown of hours by day and project
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-32">Day</TableHead>
                <TableHead>Entries</TableHead>
                <TableHead className="w-24 text-right">Hours</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entriesByDay.map(({ day, entries: dayEntries, totalHours }) => (
                <TableRow key={day.toISOString()}>
                  <TableCell>
                    <div>
                      <div className="font-medium">
                        {day.toLocaleDateString("en-US", { weekday: "short" })}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(day)}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    {dayEntries.length > 0 ? (
                      <div className="space-y-1">
                        {dayEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center gap-2 text-sm"
                          >
                            <Badge variant="outline" className="text-xs">
                              {entry.project.key}
                            </Badge>
                            <span className="truncate max-w-xs">
                              {entry.description || "No description"}
                            </span>
                            <span className="text-muted-foreground">
                              {formatHours(entry.hours)}
                            </span>
                            {entry.is_billable && (
                              <Badge variant="success" className="text-xs">
                                $
                              </Badge>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-muted-foreground text-sm">
                        No entries
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {totalHours > 0 ? formatHours(totalHours) : "-"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Timesheet</DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this timesheet
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason for rejection..."
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setRejectDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => rejectMutation.mutate(rejectionReason)}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
            >
              Reject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
