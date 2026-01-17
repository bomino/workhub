import { format, isSameDay } from "date-fns";
import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { CalendarTaskCard } from "./CalendarTaskCard";
import type { Task } from "../TaskCard";

interface DayViewProps {
  currentDate: Date;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
}

export function DayView({ currentDate, tasks, onTaskClick }: DayViewProps) {
  const dateStr = format(currentDate, "yyyy-MM-dd");
  const { isOver, setNodeRef } = useDroppable({
    id: dateStr,
    data: { date: currentDate },
  });

  const isToday = isSameDay(currentDate, new Date());

  const dayTasks = tasks.filter((task) => {
    if (!task.due_date) return false;
    return isSameDay(new Date(task.due_date), currentDate);
  });

  return (
    <div className="border rounded-lg overflow-hidden">
      <div
        className={cn(
          "p-4 border-b text-center",
          isToday && "bg-primary/10"
        )}
      >
        <div className="text-sm text-muted-foreground">
          {format(currentDate, "EEEE")}
        </div>
        <div
          className={cn(
            "text-3xl font-bold",
            isToday && "text-primary"
          )}
        >
          {format(currentDate, "d")}
        </div>
        <div className="text-sm text-muted-foreground">
          {format(currentDate, "MMMM yyyy")}
        </div>
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "p-4 min-h-[400px] transition-colors",
          isOver && "bg-accent/50"
        )}
      >
        {dayTasks.length === 0 ? (
          <div className="text-center text-muted-foreground py-8">
            No tasks scheduled for this day
          </div>
        ) : (
          <div className="space-y-2">
            {dayTasks.map((task) => (
              <div
                key={task.id}
                className="p-3 border rounded-lg hover:bg-accent/50 transition-colors"
              >
                <CalendarTaskCard task={task} onClick={onTaskClick} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
