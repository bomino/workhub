import { useState } from "react";
import { DndContext, DragEndEvent, DragOverlay, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { CalendarHeader, CalendarViewMode } from "./calendar/CalendarHeader";
import { MonthView } from "./calendar/MonthView";
import { WeekView } from "./calendar/WeekView";
import { DayView } from "./calendar/DayView";
import { CalendarTaskCard } from "./calendar/CalendarTaskCard";
import { TaskQuickView } from "./TaskQuickView";
import { EditTaskDialog } from "./EditTaskDialog";
import { TaskDetailSheet } from "./TaskDetailSheet";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Task } from "./TaskCard";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface CalendarViewProps {
  tasks: Task[] | undefined;
  isLoading: boolean;
  onDueDateChange: (taskId: string, dueDate: string) => void;
  users?: User[];
}

export function CalendarView({ tasks, isLoading, onDueDateChange, users }: CalendarViewProps) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [popoverOpen, setPopoverOpen] = useState(false);
  const [showUnscheduled, setShowUnscheduled] = useState(false);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const scheduledTasks = tasks?.filter((t) => t.due_date) || [];
  const unscheduledTasks = tasks?.filter((t) => !t.due_date) || [];

  const handleDragStart = (event: { active: { data: { current?: { task?: Task } } } }) => {
    const task = event.active.data.current?.task;
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;

    if (!over) return;

    const taskId = active.id as string;
    const targetDate = over.id as string;

    if (targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      onDueDateChange(taskId, targetDate);
    }
  };

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setPopoverOpen(true);
  };

  const handleDateClick = (date: Date) => {
    setCurrentDate(date);
    if (viewMode === "month") {
      setViewMode("day");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-9 w-[200px]" />
          <Skeleton className="h-9 w-[120px]" />
        </div>
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="space-y-4">
        <CalendarHeader
          currentDate={currentDate}
          viewMode={viewMode}
          onDateChange={setCurrentDate}
          onViewModeChange={setViewMode}
        />

        <Popover open={popoverOpen} onOpenChange={setPopoverOpen}>
          <PopoverTrigger asChild>
            <span className="hidden" />
          </PopoverTrigger>
          <PopoverContent className="w-80" align="start">
            {selectedTask && (
              <TaskQuickView
                task={selectedTask}
                onEdit={() => {
                  setPopoverOpen(false);
                  setEditDialogOpen(true);
                }}
                onViewDetails={() => {
                  setPopoverOpen(false);
                  setDetailSheetOpen(true);
                }}
              />
            )}
          </PopoverContent>
        </Popover>

        <EditTaskDialog
          task={selectedTask}
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          users={users}
        />

        <TaskDetailSheet
          task={selectedTask}
          open={detailSheetOpen}
          onOpenChange={setDetailSheetOpen}
          onEdit={() => {
            setDetailSheetOpen(false);
            setEditDialogOpen(true);
          }}
        />

        {viewMode === "month" && (
          <MonthView
            currentDate={currentDate}
            tasks={scheduledTasks}
            onTaskClick={handleTaskClick}
            onDateClick={handleDateClick}
          />
        )}

        {viewMode === "week" && (
          <WeekView
            currentDate={currentDate}
            tasks={scheduledTasks}
            onTaskClick={handleTaskClick}
            onDateClick={handleDateClick}
          />
        )}

        {viewMode === "day" && (
          <DayView
            currentDate={currentDate}
            tasks={scheduledTasks}
            onTaskClick={handleTaskClick}
          />
        )}

        {unscheduledTasks.length > 0 && (
          <div className="border rounded-lg">
            <button
              onClick={() => setShowUnscheduled(!showUnscheduled)}
              className="flex items-center justify-between w-full p-3 hover:bg-accent/50 transition-colors"
            >
              <span className="text-sm font-medium">
                Unscheduled Tasks ({unscheduledTasks.length})
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 transition-transform",
                  showUnscheduled && "rotate-180"
                )}
              />
            </button>
            {showUnscheduled && (
              <div className="p-3 pt-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {unscheduledTasks.map((task) => (
                  <CalendarTaskCard
                    key={task.id}
                    task={task}
                    onClick={handleTaskClick}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <DragOverlay>
          {activeTask ? (
            <div className="bg-card border rounded p-2 shadow-lg text-xs">
              <span className="text-muted-foreground mr-1">{activeTask.project.key}</span>
              {activeTask.title}
            </div>
          ) : null}
        </DragOverlay>
      </div>
    </DndContext>
  );
}
