import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  formatDate,
  formatHours,
  getWeekStart,
  getDaysInWeek,
  isSameDay,
  toApiDate,
} from "@/lib/utils";

interface TimeEntry {
  id: string;
  date: string;
  hours: number;
  description: string;
  is_billable: boolean;
  billing_rate: string | null;
  project: { id: string; name: string; key: string };
  task: { id: string; title: string } | null;
  user: { id: string; first_name: string; last_name: string };
}

interface Project {
  id: string;
  name: string;
  key: string;
}

interface Task {
  id: string;
  title: string;
  project: { id: string };
}

interface CreateTimeEntryData {
  date: string;
  hours: number;
  description: string;
  project: string;
  task?: string;
  is_billable: boolean;
}

function WeekNavigator({
  weekStart,
  onPrevious,
  onNext,
  onToday,
}: {
  weekStart: Date;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
}) {
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="icon" onClick={onPrevious}>
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Button variant="outline" onClick={onToday}>
        Today
      </Button>
      <Button variant="outline" size="icon" onClick={onNext}>
        <ChevronRight className="h-4 w-4" />
      </Button>
      <span className="ml-2 text-sm text-muted-foreground">
        {formatDate(weekStart)} - {formatDate(weekEnd)}
      </span>
    </div>
  );
}

function TimeEntriesSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export default function TimeEntriesPage() {
  const queryClient = useQueryClient();
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date(), 1));
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(toApiDate(new Date()));
  const [formData, setFormData] = useState<CreateTimeEntryData>({
    date: toApiDate(new Date()),
    hours: 0,
    description: "",
    project: "",
    task: "",
    is_billable: true,
  });

  const days = getDaysInWeek(weekStart);

  const { data: entries, isLoading } = useQuery({
    queryKey: ["time-entries", toApiDate(weekStart)],
    queryFn: async () => {
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6);
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<TimeEntry>>
      >("/time-entries/", {
        params: {
          date_from: toApiDate(weekStart),
          date_to: toApiDate(weekEnd),
        },
      });
      return response.data.data.results;
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["projects", "list"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Project>>
      >("/projects/", { params: { limit: 100 } });
      return response.data.data.results;
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["tasks", "list", formData.project],
    queryFn: async () => {
      if (!formData.project) return [];
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Task>>
      >("/tasks/", { params: { project: formData.project, limit: 100 } });
      return response.data.data.results;
    },
    enabled: !!formData.project,
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateTimeEntryData) => {
      const payload = { ...data };
      if (!payload.task) delete payload.task;
      const response = await apiClient.post<ApiResponse<TimeEntry>>(
        "/time-entries/",
        payload
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["time-entries"] });
      setIsCreateOpen(false);
      setFormData({
        date: selectedDate,
        hours: 0,
        description: "",
        project: "",
        task: "",
        is_billable: true,
      });
      toast.success("Time entry logged");
    },
    onError: () => {
      toast.error("Failed to log time entry");
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const handlePreviousWeek = () => {
    const prev = new Date(weekStart);
    prev.setDate(prev.getDate() - 7);
    setWeekStart(prev);
  };

  const handleNextWeek = () => {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + 7);
    setWeekStart(next);
  };

  const handleToday = () => {
    setWeekStart(getWeekStart(new Date(), 1));
  };

  const openCreateForDate = (date: Date) => {
    const dateStr = toApiDate(date);
    setSelectedDate(dateStr);
    setFormData({ ...formData, date: dateStr });
    setIsCreateOpen(true);
  };

  const entriesByDay = days.map((day) => {
    const dayEntries =
      entries?.filter((entry) =>
        isSameDay(new Date(entry.date + "T00:00:00"), day)
      ) || [];
    const totalHours = dayEntries.reduce((sum, e) => sum + e.hours, 0);
    return { day, entries: dayEntries, totalHours };
  });

  const weekTotal = entriesByDay.reduce((sum, d) => sum + d.totalHours, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Time Entries</h1>
          <p className="text-muted-foreground">
            Log and track your work hours
          </p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Log Time
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form onSubmit={handleCreate}>
              <DialogHeader>
                <DialogTitle>Log Time</DialogTitle>
                <DialogDescription>
                  Record time spent on a project or task
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="date">Date</Label>
                    <Input
                      id="date"
                      type="date"
                      value={formData.date}
                      onChange={(e) =>
                        setFormData({ ...formData, date: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="hours">Hours</Label>
                    <Input
                      id="hours"
                      type="number"
                      step="0.25"
                      min="0"
                      max="24"
                      value={formData.hours || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          hours: parseFloat(e.target.value) || 0,
                        })
                      }
                      required
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Project</Label>
                  <Select
                    value={formData.project}
                    onValueChange={(value) =>
                      setFormData({ ...formData, project: value, task: "" })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select project" />
                    </SelectTrigger>
                    <SelectContent>
                      {projects?.map((project) => (
                        <SelectItem key={project.id} value={project.id}>
                          {project.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {formData.project && tasks && tasks.length > 0 && (
                  <div className="space-y-2">
                    <Label>Task (Optional)</Label>
                    <Select
                      value={formData.task}
                      onValueChange={(value) =>
                        setFormData({ ...formData, task: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select task" />
                      </SelectTrigger>
                      <SelectContent>
                        {tasks.map((task) => (
                          <SelectItem key={task.id} value={task.id}>
                            {task.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) =>
                      setFormData({ ...formData, description: e.target.value })
                    }
                    placeholder="What did you work on?"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_billable"
                    checked={formData.is_billable}
                    onChange={(e) =>
                      setFormData({ ...formData, is_billable: e.target.checked })
                    }
                    className="rounded border-input"
                  />
                  <Label htmlFor="is_billable">Billable</Label>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? "Saving..." : "Log Time"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center justify-between">
        <WeekNavigator
          weekStart={weekStart}
          onPrevious={handlePreviousWeek}
          onNext={handleNextWeek}
          onToday={handleToday}
        />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Week Total:</span>
          <Badge variant="secondary" className="text-base">
            {formatHours(weekTotal)}
          </Badge>
        </div>
      </div>

      {isLoading ? (
        <TimeEntriesSkeleton />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">Day</TableHead>
                  <TableHead>Entries</TableHead>
                  <TableHead className="w-24 text-right">Total</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entriesByDay.map(({ day, entries: dayEntries, totalHours }) => {
                  const isToday = isSameDay(day, new Date());
                  return (
                    <TableRow key={day.toISOString()}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          <div>
                            <div className="font-medium">
                              {day.toLocaleDateString("en-US", {
                                weekday: "short",
                              })}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {formatDate(day)}
                            </div>
                          </div>
                          {isToday && <Badge variant="outline">Today</Badge>}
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
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openCreateForDate(day)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
