import {
  startOfWeek,
  eachDayOfInterval,
  addDays,
  format,
  isSameDay,
} from "date-fns";
import { useDroppable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { CalendarTaskCard } from "./CalendarTaskCard";
import type { Task } from "../TaskCard";

interface WeekViewProps {
  currentDate: Date;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  onDateClick?: (date: Date) => void;
}

interface DayColumnProps {
  date: Date;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  onDateClick?: (date: Date) => void;
}

function DayColumn({ date, tasks, onTaskClick, onDateClick }: DayColumnProps) {
  const dateStr = format(date, "yyyy-MM-dd");
  const { isOver, setNodeRef } = useDroppable({
    id: dateStr,
    data: { date },
  });

  const isToday = isSameDay(date, new Date());

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex-1 min-w-[120px] border-r last:border-r-0",
        isOver && "bg-accent/50"
      )}
    >
      <button
        onClick={() => onDateClick?.(date)}
        className={cn(
          "w-full p-2 text-center border-b hover:bg-accent/50 transition-colors",
          isToday && "bg-primary/10"
        )}
      >
        <div className="text-xs text-muted-foreground">
          {format(date, "EEE")}
        </div>
        <div
          className={cn(
            "text-lg font-medium",
            isToday && "text-primary"
          )}
        >
          {format(date, "d")}
        </div>
      </button>
      <div className="p-1 space-y-1 min-h-[400px]">
        {tasks.map((task) => (
          <CalendarTaskCard key={task.id} task={task} onClick={onTaskClick} />
        ))}
      </div>
    </div>
  );
}

export function WeekView({
  currentDate,
  tasks,
  onTaskClick,
  onDateClick,
}: WeekViewProps) {
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 });
  const days = eachDayOfInterval({
    start: weekStart,
    end: addDays(weekStart, 6),
  });

  const getTasksForDate = (date: Date): Task[] => {
    return tasks.filter((task) => {
      if (!task.due_date) return false;
      return isSameDay(new Date(task.due_date), date);
    });
  };

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="flex">
        {days.map((day) => (
          <DayColumn
            key={format(day, "yyyy-MM-dd")}
            date={day}
            tasks={getTasksForDate(day)}
            onTaskClick={onTaskClick}
            onDateClick={onDateClick}
          />
        ))}
      </div>
    </div>
  );
}
