import { useState } from "react";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskCard, Task } from "./TaskCard";
import { EditTaskDialog } from "./EditTaskDialog";
import { TaskDetailSheet } from "./TaskDetailSheet";

export const columns = [
  { id: "backlog", title: "Backlog" },
  { id: "todo", title: "To Do" },
  { id: "in_progress", title: "In Progress" },
  { id: "in_review", title: "In Review" },
  { id: "done", title: "Done" },
];

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface KanbanColumnProps {
  column: { id: string; title: string };
  tasks: Task[];
  isLoading: boolean;
  onTaskClick: (task: Task) => void;
}

function KanbanColumn({ column, tasks, isLoading, onTaskClick }: KanbanColumnProps) {
  return (
    <div className="flex-1 min-w-[280px]">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-sm font-medium">
            <span>{column.title}</span>
            <Badge variant="secondary">{tasks.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 min-h-[200px]">
          {isLoading ? (
            <>
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </>
          ) : (
            <SortableContext
              items={tasks.map((t) => t.id)}
              strategy={verticalListSortingStrategy}
            >
              {tasks.map((task) => (
                <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task)} />
              ))}
            </SortableContext>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

interface KanbanViewProps {
  tasks: Task[] | undefined;
  isLoading: boolean;
  onStatusChange: (taskId: string, newStatus: string) => void;
  users?: User[];
}

export function KanbanView({ tasks, isLoading, onStatusChange, users }: KanbanViewProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const handleTaskClick = (task: Task) => {
    setSelectedTask(task);
    setDetailSheetOpen(true);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks?.find((t) => t.id === event.active.id);
    if (task) setActiveTask(task);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;

    if (!over) return;

    const taskId = active.id as string;
    const task = tasks?.find((t) => t.id === taskId);

    if (!task) return;

    const targetColumnId = columns.find((col) =>
      tasks?.some((t) => t.id === over.id && t.status === col.id)
    )?.id;

    const newStatus = targetColumnId || (over.id as string);

    if (
      newStatus !== task.status &&
      columns.some((col) => col.id === newStatus)
    ) {
      onStatusChange(taskId, newStatus);
    }
  };

  const tasksByColumn = columns.reduce((acc, column) => {
    acc[column.id] = tasks?.filter((t) => t.status === column.id) || [];
    return acc;
  }, {} as Record<string, Task[]>);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((column) => (
          <KanbanColumn
            key={column.id}
            column={column}
            tasks={tasksByColumn[column.id]}
            isLoading={isLoading}
            onTaskClick={handleTaskClick}
          />
        ))}
      </div>
      <DragOverlay>
        {activeTask ? <TaskCard task={activeTask} isDragging /> : null}
      </DragOverlay>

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
    </DndContext>
  );
}
