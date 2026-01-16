import { useQuery } from "@tanstack/react-query";
import {
  FolderKanban,
  CheckSquare,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { formatHours, formatDate } from "@/lib/utils";

interface DashboardStats {
  projects: { total: number; active: number };
  tasks: { total: number; completed: number; overdue: number };
  timeThisWeek: number;
  pendingApprovals: number;
}

interface Project {
  id: string;
  name: string;
  key: string;
  status: string;
  progress: number;
}

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  due_date: string | null;
  project: { id: string; name: string; key: string };
}

function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
}: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle && (
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        )}
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i}>
            <CardHeader className="pb-2">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ["projects", "dashboard"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Project>>
      >("/projects/", { params: { limit: 5, status: "active" } });
      return response.data.data.results;
    },
  });

  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ["tasks", "dashboard"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Task>>
      >("/tasks/", { params: { limit: 5, assigned_to: "me" } });
      return response.data.data.results;
    },
  });

  const isLoading = projectsLoading || tasksLoading;

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const stats: DashboardStats = {
    projects: { total: projects?.length || 0, active: projects?.length || 0 },
    tasks: {
      total: tasks?.length || 0,
      completed: tasks?.filter((t) => t.status === "done").length || 0,
      overdue: 0,
    },
    timeThisWeek: 32.5,
    pendingApprovals: 2,
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Overview of your projects and tasks
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Active Projects"
          value={stats.projects.active}
          subtitle={`${stats.projects.total} total`}
          icon={FolderKanban}
        />
        <StatCard
          title="My Tasks"
          value={stats.tasks.total}
          subtitle={`${stats.tasks.completed} completed`}
          icon={CheckSquare}
        />
        <StatCard
          title="Hours This Week"
          value={formatHours(stats.timeThisWeek)}
          subtitle="Target: 40h"
          icon={Clock}
        />
        <StatCard
          title="Pending Approvals"
          value={stats.pendingApprovals}
          icon={AlertCircle}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Projects</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {projects && projects.length > 0 ? (
              projects.map((project) => (
                <div
                  key={project.id}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{project.name}</span>
                      <Badge variant="secondary">{project.key}</Badge>
                    </div>
                    <Progress
                      value={project.progress || 0}
                      className="mt-2 h-1.5 w-32"
                    />
                  </div>
                  <Badge
                    variant={
                      project.status === "active" ? "default" : "secondary"
                    }
                  >
                    {project.status}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-center text-muted-foreground">
                No projects yet
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>My Tasks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {tasks && tasks.length > 0 ? (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {task.project.key} •{" "}
                      {task.due_date ? formatDate(task.due_date) : "No due date"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      task.priority === "high" || task.priority === "critical"
                        ? "destructive"
                        : task.priority === "medium"
                        ? "warning"
                        : "secondary"
                    }
                  >
                    {task.priority}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-center text-muted-foreground">
                No tasks assigned
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
