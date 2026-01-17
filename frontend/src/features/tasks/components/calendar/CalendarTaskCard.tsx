import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import type { Task } from "../TaskCard";

interface CalendarTaskCardProps {
  task: Task;
  onClick?: (task: Task) => void;
}

const priorityBorder: Record<string, string> = {
  critical: "border-l-2 border-l-red-500",
  high: "border-l-2 border-l-orange-500",
  medium: "border-l-2 border-l-blue-500",
  low: "border-l-2 border-l-gray-400",
};

export function CalendarTaskCard({ task, onClick }: CalendarTaskCardProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });

  const isOverdue =
    task.due_date &&
    new Date(task.due_date) < new Date() &&
    task.status !== "done";

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick?.(task);
  };

  return (
    <button
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={handleClick}
      className={cn(
        "w-full text-left text-xs p-1 rounded truncate cursor-pointer",
        "transition-colors",
        priorityBorder[task.priority] || "border-l-2 border-l-gray-400",
        isOverdue && "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
        !isOverdue && "bg-muted hover:bg-accent",
        isDragging && "opacity-50 shadow-lg z-50"
      )}
    >
      <span className="text-muted-foreground mr-1">{task.project.key}</span>
      {task.title}
    </button>
  );
}
