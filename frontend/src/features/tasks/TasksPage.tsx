import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Search, LayoutGrid, Calendar } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { KanbanView, columns } from "./components/KanbanView";
import { CalendarView } from "./components/CalendarView";
import { CreateTaskDialog, CreateTaskData } from "./components/CreateTaskDialog";
import type { Task } from "./components/TaskCard";

interface Project {
  id: string;
  name: string;
  key: string;
}

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

type ViewMode = "kanban" | "calendar";

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("kanban");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formData, setFormData] = useState<CreateTaskData>({
    title: "",
    description: "",
    project: "",
    priority: "medium",
    status: "backlog",
    task_type: "task",
    assignee: "",
    due_date: "",
    estimated_hours: "",
    story_points: "",
  });

  const { data: tasks, isLoading } = useQuery({
    queryKey: ["tasks", search, projectFilter],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (search) params.search = search;
      if (projectFilter && projectFilter !== "all") params.project = projectFilter;
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Task>>
      >("/tasks/", { params });
      return response.data.data.results;
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["projects", "list"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Project> | Project[]>
      >("/projects/", { params: { limit: 100 } });
      const data = response.data.data;
      return Array.isArray(data) ? data : data.results;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<User> | User[]>
      >("/users/");
      const data = response.data.data;
      return Array.isArray(data) ? data : data.results;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: CreateTaskData) => {
      const submitData = {
        title: data.title,
        description: data.description,
        project: parseInt(data.project),
        priority: data.priority,
        status: data.status,
        task_type: data.task_type,
        assignee: data.assignee ? parseInt(data.assignee) : null,
        due_date: data.due_date || null,
        estimated_hours: data.estimated_hours ? parseFloat(data.estimated_hours) : null,
        story_points: data.story_points ? parseInt(data.story_points) : null,
      };
      const response = await apiClient.post<ApiResponse<Task>>("/tasks/", submitData);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      setIsCreateOpen(false);
      setFormData({
        title: "",
        description: "",
        project: "",
        priority: "medium",
        status: "backlog",
        task_type: "task",
        assignee: "",
        due_date: "",
        estimated_hours: "",
        story_points: "",
      });
      toast.success("Task created successfully");
    },
    onError: () => {
      toast.error("Failed to create task");
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const response = await apiClient.post<ApiResponse<Task>>(
        `/tasks/${id}/status/`,
        { status }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: () => {
      toast.error("Failed to update task status");
    },
  });

  const updateDueDateMutation = useMutation({
    mutationFn: async ({ id, due_date }: { id: string; due_date: string }) => {
      const response = await apiClient.patch<ApiResponse<Task>>(
        `/tasks/${id}/`,
        { due_date }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task rescheduled");
    },
    onError: () => {
      toast.error("Failed to reschedule task");
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const handleStatusChange = (taskId: string, newStatus: string) => {
    updateStatusMutation.mutate({ id: taskId, status: newStatus });
  };

  const handleDueDateChange = (taskId: string, dueDate: string) => {
    updateDueDateMutation.mutate({ id: taskId, due_date: dueDate });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Tasks</h1>
          <p className="text-muted-foreground">
            Manage and track your tasks across projects
          </p>
        </div>
        <CreateTaskDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          formData={formData}
          onFormDataChange={setFormData}
          onSubmit={handleCreate}
          projects={projects}
          users={users}
          isPending={createMutation.isPending}
          columns={columns}
          existingTasks={tasks}
        />
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="All projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {projects?.map((project) => (
              <SelectItem key={project.id} value={String(project.id)}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as ViewMode)}>
          <TabsList>
            <TabsTrigger value="kanban" className="gap-2">
              <LayoutGrid className="h-4 w-4" />
              Board
            </TabsTrigger>
            <TabsTrigger value="calendar" className="gap-2">
              <Calendar className="h-4 w-4" />
              Calendar
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {viewMode === "kanban" ? (
        <KanbanView
          tasks={tasks}
          isLoading={isLoading}
          onStatusChange={handleStatusChange}
          users={users}
        />
      ) : (
        <CalendarView
          tasks={tasks}
          isLoading={isLoading}
          onDueDateChange={handleDueDateChange}
          users={users}
        />
      )}
    </div>
  );
}
