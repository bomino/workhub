import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  format,
} from "date-fns";
import { CalendarCell } from "./CalendarCell";
import type { Task } from "../TaskCard";

interface MonthViewProps {
  currentDate: Date;
  tasks: Task[];
  onTaskClick?: (task: Task) => void;
  onDateClick?: (date: Date) => void;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function MonthView({
  currentDate,
  tasks,
  onTaskClick,
  onDateClick,
}: MonthViewProps) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const getTasksForDate = (date: Date): Task[] => {
    return tasks.filter((task) => {
      if (!task.due_date) return false;
      return isSameDay(new Date(task.due_date), date);
    });
  };

  return (
    <div className="border-l border-t rounded-lg overflow-hidden">
      <div className="grid grid-cols-7">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="border-b border-r p-2 text-center text-sm font-medium bg-muted/50"
          >
            {day}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((day) => (
          <CalendarCell
            key={format(day, "yyyy-MM-dd")}
            date={day}
            tasks={getTasksForDate(day)}
            isCurrentMonth={isSameMonth(day, currentDate)}
            onTaskClick={onTaskClick}
            onDateClick={onDateClick}
          />
        ))}
      </div>
    </div>
  );
}
