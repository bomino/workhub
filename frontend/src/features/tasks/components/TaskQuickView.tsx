import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatDate, getInitials } from "@/lib/utils";
import { Task, priorityColors } from "./TaskCard";

interface TaskQuickViewProps {
  task: Task;
  onEdit?: () => void;
  onViewDetails?: () => void;
}

export function TaskQuickView({ task, onEdit, onViewDetails }: TaskQuickViewProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Badge variant={priorityColors[task.priority]}>{task.priority}</Badge>
        <span className="text-xs text-muted-foreground">{task.project.key}</span>
        <Badge variant="outline" className="text-xs">
          {task.status.replace("_", " ")}
        </Badge>
      </div>

      <h4 className="font-medium leading-tight">{task.title}</h4>

      {task.description && (
        <p className="text-sm text-muted-foreground line-clamp-3">
          {task.description}
        </p>
      )}

      <div className="flex items-center justify-between text-sm">
        {task.assignee ? (
          <div className="flex items-center gap-2">
            <Avatar className="h-5 w-5">
              <AvatarImage src={task.assignee.avatar_url || undefined} />
              <AvatarFallback className="text-xs">
                {getInitials(task.assignee.first_name, task.assignee.last_name)}
              </AvatarFallback>
            </Avatar>
            <span className="text-muted-foreground">
              {task.assignee.first_name} {task.assignee.last_name}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">Unassigned</span>
        )}

        {task.due_date && (
          <span className="text-muted-foreground">{formatDate(task.due_date)}</span>
        )}
      </div>

      {task.estimated_hours && (
        <div className="text-xs text-muted-foreground">
          Estimated: {task.estimated_hours}h
        </div>
      )}

      <div className="flex gap-2 pt-2 border-t">
        <Button size="sm" variant="outline" className="flex-1" onClick={onEdit}>
          Edit
        </Button>
        <Button size="sm" className="flex-1" onClick={onViewDetails}>
          View Details
        </Button>
      </div>
    </div>
  );
}
