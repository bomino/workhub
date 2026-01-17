import { useDroppable } from "@dnd-kit/core";
import { format, isSameDay } from "date-fns";
import { cn } from "@/lib/utils";
import { CalendarTaskCard } from "./CalendarTaskCard";
import type { Task } from "../TaskCard";

interface CalendarCellProps {
  date: Date;
  tasks: Task[];
  isCurrentMonth: boolean;
  onTaskClick?: (task: Task) => void;
  onDateClick?: (date: Date) => void;
}

const MAX_VISIBLE_TASKS = 3;

export function CalendarCell({
  date,
  tasks,
  isCurrentMonth,
  onTaskClick,
  onDateClick,
}: CalendarCellProps) {
  const dateStr = format(date, "yyyy-MM-dd");
  const { isOver, setNodeRef } = useDroppable({
    id: dateStr,
    data: { date },
  });

  const isToday = isSameDay(date, new Date());
  const visibleTasks = tasks.slice(0, MAX_VISIBLE_TASKS);
  const hiddenCount = tasks.length - MAX_VISIBLE_TASKS;

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-h-[100px] border-b border-r p-1 transition-colors relative",
        !isCurrentMonth && "bg-muted/30 text-muted-foreground",
        isOver && "bg-accent/50 ring-2 ring-primary ring-inset",
        "hover:bg-accent/20"
      )}
    >
      <button
        onClick={() => onDateClick?.(date)}
        className={cn(
          "w-6 h-6 flex items-center justify-center rounded-full text-sm mb-1",
          isToday && "bg-primary text-primary-foreground font-semibold",
          !isToday && "hover:bg-accent"
        )}
      >
        {format(date, "d")}
      </button>
      <div className="space-y-1 pointer-events-auto">
        {visibleTasks.map((task) => (
          <CalendarTaskCard key={task.id} task={task} onClick={onTaskClick} />
        ))}
        {hiddenCount > 0 && (
          <button
            onClick={() => onDateClick?.(date)}
            className="text-xs text-muted-foreground hover:text-foreground pl-1"
          >
            +{hiddenCount} more
          </button>
        )}
      </div>
    </div>
  );
}
