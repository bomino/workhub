import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  X,
  Calendar,
  Clock,
  User,
  Flag,
  Tag,
  Trash2,
  Edit2,
  Folder,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDate, getInitials, cn } from "@/lib/utils";
import { apiClient } from "@/lib/api-client";
import type { Task } from "./TaskCard";
import { priorityColors } from "./TaskCard";

interface TaskDetailSheetProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEdit?: () => void;
}

const statusLabels: Record<string, string> = {
  backlog: "Backlog",
  todo: "To Do",
  in_progress: "In Progress",
  in_review: "In Review",
  done: "Done",
};

const taskTypeLabels: Record<string, string> = {
  task: "Task",
  bug: "Bug",
  feature: "Feature",
  story: "Story",
  epic: "Epic",
};

export function TaskDetailSheet({
  task,
  open,
  onOpenChange,
  onEdit,
}: TaskDetailSheetProps) {
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiClient.delete(`/tasks/${task?.id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      onOpenChange(false);
      toast.success("Task deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete task");
    },
  });

  if (!task || !open) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={() => onOpenChange(false)}
      />
      <div
        className={cn(
          "fixed inset-y-0 right-0 z-50 w-full max-w-md bg-background shadow-xl border-l",
          "transform transition-transform duration-300 ease-in-out",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 border-b bg-muted/30">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs font-mono">
                {task.project.key}
              </Badge>
              <Badge variant={priorityColors[task.priority]} className="capitalize">
                {task.priority}
              </Badge>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => {
                  onOpenChange(false);
                  onEdit?.();
                }}
                title="Edit task"
              >
                <Edit2 className="h-4 w-4" />
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" size="icon" title="Delete task">
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete Task</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete "{task.title}"? This action
                      cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => deleteMutation.mutate()}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {deleteMutation.isPending ? "Deleting..." : "Delete"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div>
              <h2 className="text-xl font-semibold leading-tight">{task.title}</h2>
              {task.description && (
                <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                  {task.description}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3">
                Details
              </h3>
              <div className="rounded-lg border bg-card">
                <div className="flex items-center gap-3 p-3 border-b">
                  <Flag className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Status</span>
                  <span className="text-sm font-medium">
                    {statusLabels[task.status] || task.status}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-3 border-b">
                  <Tag className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Type</span>
                  <span className="text-sm font-medium">
                    {taskTypeLabels[task.task_type] || task.task_type}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-3 border-b">
                  <User className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Assignee</span>
                  {task.assignee ? (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-5 w-5">
                        <AvatarImage src={task.assignee.avatar_url || undefined} />
                        <AvatarFallback className="text-[10px]">
                          {getInitials(
                            task.assignee.first_name,
                            task.assignee.last_name
                          )}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium">
                        {task.assignee.first_name} {task.assignee.last_name}
                      </span>
                    </div>
                  ) : (
                    <span className="text-sm text-muted-foreground">Unassigned</span>
                  )}
                </div>

                <div className="flex items-center gap-3 p-3 border-b">
                  <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Due Date</span>
                  <span className="text-sm font-medium">
                    {task.due_date ? formatDate(task.due_date) : "—"}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-3 border-b">
                  <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Estimated</span>
                  <span className="text-sm font-medium">
                    {task.estimated_hours ? `${task.estimated_hours} hours` : "—"}
                  </span>
                </div>

                <div className="flex items-center gap-3 p-3">
                  <Folder className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm text-muted-foreground w-24">Project</span>
                  <span className="text-sm font-medium">{task.project.name}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
