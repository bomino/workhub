import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { DatePicker } from "@/components/ui/date-picker";
import { apiClient, ApiResponse } from "@/lib/api-client";
import { toApiDate, parseApiDate } from "@/lib/utils";
import type { Task } from "./TaskCard";
import { columns } from "./KanbanView";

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

interface EditTaskFormData {
  title: string;
  description: string;
  priority: string;
  status: string;
  task_type: string;
  assignee: string;
  due_date: string;
  estimated_hours: string;
  story_points: string;
}

interface EditTaskDialogProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects?: Project[];
  users?: User[];
}

export function EditTaskDialog({
  task,
  open,
  onOpenChange,
  users,
}: EditTaskDialogProps) {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<EditTaskFormData>({
    title: "",
    description: "",
    priority: "medium",
    status: "backlog",
    task_type: "task",
    assignee: "",
    due_date: "",
    estimated_hours: "",
    story_points: "",
  });

  useEffect(() => {
    if (task && open) {
      setFormData({
        title: task.title,
        description: task.description || "",
        priority: task.priority,
        status: task.status,
        task_type: task.task_type || "task",
        assignee: task.assignee?.id ? String(task.assignee.id) : "",
        due_date: task.due_date || "",
        estimated_hours: task.estimated_hours?.toString() || "",
        story_points: "",
      });
    }
  }, [task, open]);

  const updateMutation = useMutation({
    mutationFn: async (data: EditTaskFormData) => {
      const submitData = {
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        task_type: data.task_type,
        assignee: data.assignee ? parseInt(data.assignee) : null,
        due_date: data.due_date || null,
        estimated_hours: data.estimated_hours ? parseFloat(data.estimated_hours) : null,
        story_points: data.story_points ? parseInt(data.story_points) : null,
      };
      const response = await apiClient.patch<ApiResponse<Task>>(
        `/tasks/${task?.id}/`,
        submitData
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      onOpenChange(false);
      toast.success("Task updated successfully");
    },
    onError: () => {
      toast.error("Failed to update task");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Edit Task</DialogTitle>
            <DialogDescription>
              Update task details for {task.project.key}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title</Label>
              <Input
                id="edit-title"
                value={formData.title}
                onChange={(e) =>
                  setFormData({ ...formData, title: e.target.value })
                }
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Project</Label>
                <Input value={task.project.name} disabled />
              </div>
              <div className="space-y-2">
                <Label>Task Type</Label>
                <Select
                  value={formData.task_type}
                  onValueChange={(value) =>
                    setFormData({ ...formData, task_type: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="task">Task</SelectItem>
                    <SelectItem value="bug">Bug</SelectItem>
                    <SelectItem value="feature">Feature</SelectItem>
                    <SelectItem value="story">Story</SelectItem>
                    <SelectItem value="epic">Epic</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label>Assignee</Label>
              <Select
                value={formData.assignee || "unassigned"}
                onValueChange={(value) =>
                  setFormData({ ...formData, assignee: value === "unassigned" ? "" : value })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select assignee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {users?.map((user) => (
                    <SelectItem key={user.id} value={String(user.id)}>
                      {user.first_name} {user.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Separator />
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Due Date</Label>
                <DatePicker
                  value={formData.due_date ? parseApiDate(formData.due_date) : undefined}
                  onChange={(date) =>
                    setFormData({
                      ...formData,
                      due_date: date ? toApiDate(date) : "",
                    })
                  }
                  placeholder="Select due date"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-estimated_hours">Estimated Hours</Label>
                <Input
                  id="edit-estimated_hours"
                  type="number"
                  min="0"
                  step="0.5"
                  value={formData.estimated_hours}
                  onChange={(e) =>
                    setFormData({ ...formData, estimated_hours: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select
                  value={formData.priority}
                  onValueChange={(value) =>
                    setFormData({ ...formData, priority: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) =>
                    setFormData({ ...formData, status: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {columns.map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        {col.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-story_points">Story Points</Label>
                <Input
                  id="edit-story_points"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.story_points}
                  onChange={(e) =>
                    setFormData({ ...formData, story_points: e.target.value })
                  }
                  placeholder="0"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
