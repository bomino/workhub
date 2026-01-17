import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Users, Calendar, Clock, Plus, Trash2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { DatePicker } from "@/components/ui/date-picker";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { formatDate, getInitials, toApiDate, parseApiDate } from "@/lib/utils";

interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface ProjectMember {
  id: string;
  user: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  };
  role: string;
}

interface Milestone {
  id: string;
  name: string;
  description: string;
  due_date: string | null;
  status: string;
  position: number;
  task_count: number;
  completed_task_count: number;
  progress_percentage: number;
}

interface MilestoneFormData {
  name: string;
  description: string;
  due_date: string;
  status: string;
}

interface Project {
  id: string;
  name: string;
  key: string;
  description: string;
  status: string;
  priority: string;
  visibility: string;
  start_date: string | null;
  end_date: string | null;
  budget_hours: number | null;
  budget_amount: string | null;
  owner: { id: string; first_name: string; last_name: string };
  created_at: string;
  task_count: number;
  completed_task_count: number;
}

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignee: { id: string; first_name: string; last_name: string } | null;
  due_date: string | null;
}

function ProjectDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
        <Skeleton className="h-24" />
      </div>
      <Skeleton className="h-96" />
    </div>
  );
}

interface EditProjectData {
  name: string;
  description: string;
  status: string;
  priority: string;
  visibility: string;
  start_date: string;
  end_date: string;
  owner_id: string;
}

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isRemoveMemberOpen, setIsRemoveMemberOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<ProjectMember | null>(null);
  const [addMemberData, setAddMemberData] = useState({ user_id: "", role: "member" });
  const [isAddMilestoneOpen, setIsAddMilestoneOpen] = useState(false);
  const [isEditMilestoneOpen, setIsEditMilestoneOpen] = useState(false);
  const [isDeleteMilestoneOpen, setIsDeleteMilestoneOpen] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | null>(null);
  const [milestoneFormData, setMilestoneFormData] = useState<MilestoneFormData>({
    name: "",
    description: "",
    due_date: "",
    status: "open",
  });
  const [editFormData, setEditFormData] = useState<EditProjectData>({
    name: "",
    description: "",
    status: "planning",
    priority: "medium",
    visibility: "team",
    start_date: "",
    end_date: "",
    owner_id: "",
  });

  const { data: project, isLoading: projectLoading } = useQuery({
    queryKey: ["project", id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Project>>(
        `/projects/${id}/`
      );
      return response.data.data;
    },
  });

  const { data: members } = useQuery({
    queryKey: ["project", id, "members"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<ProjectMember[]>>(
        `/projects/${id}/members/`
      );
      return response.data.data ?? [];
    },
  });

  const { data: milestones } = useQuery({
    queryKey: ["project", id, "milestones"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Milestone[]>>(
        `/projects/${id}/milestones/`
      );
      return response.data.data ?? [];
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["tasks", { project: id }],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Task> | Task[]>
      >("/tasks/", { params: { project: id } });
      const data = response.data.data;
      return Array.isArray(data) ? data : data.results;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<User> | User[]>
      >("/users/", { params: { limit: 100 } });
      const data = response.data.data;
      return Array.isArray(data) ? data : data.results;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: EditProjectData) => {
      const submitData: Record<string, unknown> = {
        name: data.name,
        description: data.description,
        status: data.status,
        priority: data.priority,
        visibility: data.visibility,
        start_date: data.start_date || null,
        end_date: data.end_date || null,
      };
      if (data.owner_id) {
        submitData.owner_id = parseInt(data.owner_id);
      }
      const response = await apiClient.patch<ApiResponse<Project>>(
        `/projects/${id}/`,
        submitData
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setIsEditOpen(false);
      toast.success("Project updated successfully");
    },
    onError: () => {
      toast.error("Failed to update project");
    },
  });

  const addMemberMutation = useMutation({
    mutationFn: async (data: { user_id: string; role: string }) => {
      const response = await apiClient.post<ApiResponse<ProjectMember>>(
        `/projects/${id}/members/`,
        { user_id: parseInt(data.user_id), role: data.role }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id, "members"] });
      setIsAddMemberOpen(false);
      setAddMemberData({ user_id: "", role: "member" });
      toast.success("Member added successfully");
    },
    onError: () => {
      toast.error("Failed to add member");
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiClient.delete(`/projects/${id}/members/${userId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id, "members"] });
      setIsRemoveMemberOpen(false);
      setSelectedMember(null);
      toast.success("Member removed successfully");
    },
    onError: () => {
      toast.error("Failed to remove member");
    },
  });

  const createMilestoneMutation = useMutation({
    mutationFn: async (data: MilestoneFormData) => {
      const response = await apiClient.post<ApiResponse<Milestone>>(
        `/projects/${id}/milestones/`,
        {
          name: data.name,
          description: data.description,
          due_date: data.due_date || null,
          status: data.status,
        }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id, "milestones"] });
      setIsAddMilestoneOpen(false);
      setMilestoneFormData({ name: "", description: "", due_date: "", status: "open" });
      toast.success("Milestone created successfully");
    },
    onError: () => {
      toast.error("Failed to create milestone");
    },
  });

  const updateMilestoneMutation = useMutation({
    mutationFn: async (data: MilestoneFormData) => {
      if (!selectedMilestone) throw new Error("No milestone selected");
      const response = await apiClient.patch<ApiResponse<Milestone>>(
        `/projects/${id}/milestones/${selectedMilestone.id}/`,
        {
          name: data.name,
          description: data.description,
          due_date: data.due_date || null,
          status: data.status,
        }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id, "milestones"] });
      setIsEditMilestoneOpen(false);
      setSelectedMilestone(null);
      setMilestoneFormData({ name: "", description: "", due_date: "", status: "open" });
      toast.success("Milestone updated successfully");
    },
    onError: () => {
      toast.error("Failed to update milestone");
    },
  });

  const deleteMilestoneMutation = useMutation({
    mutationFn: async (milestoneId: string) => {
      await apiClient.delete(`/projects/${id}/milestones/${milestoneId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["project", id, "milestones"] });
      setIsDeleteMilestoneOpen(false);
      setSelectedMilestone(null);
      toast.success("Milestone deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete milestone");
    },
  });

  const handleOpenEdit = () => {
    if (project) {
      setEditFormData({
        name: project.name,
        description: project.description || "",
        status: project.status,
        priority: project.priority,
        visibility: project.visibility,
        start_date: project.start_date || "",
        end_date: project.end_date || "",
        owner_id: project.owner?.id?.toString() || "",
      });
      setIsEditOpen(true);
    }
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(editFormData);
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    addMemberMutation.mutate(addMemberData);
  };

  const handleOpenRemoveMember = (member: ProjectMember) => {
    setSelectedMember(member);
    setIsRemoveMemberOpen(true);
  };

  const handleRemoveMember = () => {
    if (selectedMember) {
      removeMemberMutation.mutate(selectedMember.user.id);
    }
  };

  const handleAddMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    createMilestoneMutation.mutate(milestoneFormData);
  };

  const handleOpenEditMilestone = (milestone: Milestone) => {
    setSelectedMilestone(milestone);
    setMilestoneFormData({
      name: milestone.name,
      description: milestone.description || "",
      due_date: milestone.due_date || "",
      status: milestone.status,
    });
    setIsEditMilestoneOpen(true);
  };

  const handleEditMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    updateMilestoneMutation.mutate(milestoneFormData);
  };

  const handleOpenDeleteMilestone = (milestone: Milestone) => {
    setSelectedMilestone(milestone);
    setIsDeleteMilestoneOpen(true);
  };

  const handleDeleteMilestone = () => {
    if (selectedMilestone) {
      deleteMilestoneMutation.mutate(selectedMilestone.id);
    }
  };

  const availableUsers = users?.filter(
    (user) => !members?.some((member) => member.user.id === user.id)
  );

  if (projectLoading) {
    return <ProjectDetailSkeleton />;
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold">Project not found</h2>
        <Link to="/projects">
          <Button variant="link">Back to projects</Button>
        </Link>
      </div>
    );
  }

  const progress =
    project.task_count > 0
      ? Math.round((project.completed_task_count / project.task_count) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/projects">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{project.name}</h1>
            <Badge variant="outline">{project.key}</Badge>
            <Badge>{project.status.replace("_", " ")}</Badge>
          </div>
          <p className="text-muted-foreground">
            {project.description || "No description"}
          </p>
        </div>
        <Button onClick={handleOpenEdit}>Edit Project</Button>
      </div>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <form onSubmit={handleEditSubmit}>
            <DialogHeader>
              <DialogTitle>Edit Project</DialogTitle>
              <DialogDescription>
                Update your project details
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-name" className="text-right">
                  Name
                </Label>
                <Input
                  id="edit-name"
                  value={editFormData.name}
                  onChange={(e) =>
                    setEditFormData({ ...editFormData, name: e.target.value })
                  }
                  className="col-span-3"
                  required
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-description" className="text-right">
                  Description
                </Label>
                <Textarea
                  id="edit-description"
                  value={editFormData.description}
                  onChange={(e) =>
                    setEditFormData({
                      ...editFormData,
                      description: e.target.value,
                    })
                  }
                  className="col-span-3"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Status</Label>
                <Select
                  value={editFormData.status}
                  onValueChange={(value) =>
                    setEditFormData({ ...editFormData, status: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planning">Planning</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on_hold">On Hold</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="cancelled">Cancelled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Priority</Label>
                <Select
                  value={editFormData.priority}
                  onValueChange={(value) =>
                    setEditFormData({ ...editFormData, priority: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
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
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Visibility</Label>
                <Select
                  value={editFormData.visibility}
                  onValueChange={(value) =>
                    setEditFormData({ ...editFormData, visibility: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="private">Private</SelectItem>
                    <SelectItem value="team">Team</SelectItem>
                    <SelectItem value="company">Company</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Separator className="my-2" />

              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Start Date</Label>
                <div className="col-span-3">
                  <DatePicker
                    value={editFormData.start_date ? parseApiDate(editFormData.start_date) : undefined}
                    onChange={(date) =>
                      setEditFormData({
                        ...editFormData,
                        start_date: date ? toApiDate(date) : "",
                      })
                    }
                    placeholder="Select start date"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">End Date</Label>
                <div className="col-span-3">
                  <DatePicker
                    value={editFormData.end_date ? parseApiDate(editFormData.end_date) : undefined}
                    onChange={(date) =>
                      setEditFormData({
                        ...editFormData,
                        end_date: date ? toApiDate(date) : "",
                      })
                    }
                    placeholder="Select end date"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Owner</Label>
                <Select
                  value={editFormData.owner_id}
                  onValueChange={(value) =>
                    setEditFormData({ ...editFormData, owner_id: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Select owner" />
                  </SelectTrigger>
                  <SelectContent>
                    {users?.map((user) => (
                      <SelectItem key={user.id} value={String(user.id)}>
                        {user.first_name} {user.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditOpen(false)}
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

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{progress}%</div>
            <Progress value={progress} className="mt-2 h-1.5" />
            <p className="mt-1 text-xs text-muted-foreground">
              {project.completed_task_count} / {project.task_count} tasks
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Timeline
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                {project.start_date
                  ? formatDate(project.start_date)
                  : "No start date"}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                {project.end_date
                  ? formatDate(project.end_date)
                  : "No end date"}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Budget
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">
                {project.budget_hours ? `${project.budget_hours}h` : "Not set"}
              </span>
            </div>
            {project.budget_amount && (
              <div className="mt-1 text-sm text-muted-foreground">
                ${parseFloat(project.budget_amount).toLocaleString()}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Team
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{members?.length || 0} members</span>
            </div>
            <div className="mt-2 flex -space-x-2">
              {members?.slice(0, 5).map((member) => (
                <Avatar key={member.id} className="h-7 w-7 border-2 border-background">
                  <AvatarImage src={member.user.avatar_url || undefined} />
                  <AvatarFallback className="text-xs">
                    {getInitials(member.user.first_name, member.user.last_name)}
                  </AvatarFallback>
                </Avatar>
              ))}
              {members && members.length > 5 && (
                <div className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-background bg-muted text-xs">
                  +{members.length - 5}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">Tasks</TabsTrigger>
          <TabsTrigger value="milestones">Milestones</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Tasks</CardTitle>
              <CardDescription>
                All tasks in this project
              </CardDescription>
            </CardHeader>
            <CardContent>
              {tasks && tasks.length > 0 ? (
                <div className="space-y-2">
                  {tasks.map((task) => (
                    <div
                      key={task.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div>
                        <p className="font-medium">{task.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.assignee
                            ? `${task.assignee.first_name} ${task.assignee.last_name}`
                            : "Unassigned"}
                          {task.due_date && ` • Due ${formatDate(task.due_date)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{task.status}</Badge>
                        <Badge
                          variant={
                            task.priority === "critical" ||
                            task.priority === "high"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {task.priority}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No tasks yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="milestones" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Milestones</CardTitle>
                <CardDescription>
                  Project milestones and deadlines
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setIsAddMilestoneOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Milestone
              </Button>
            </CardHeader>
            <CardContent>
              {milestones && milestones.length > 0 ? (
                <div className="space-y-3">
                  {milestones.map((milestone) => (
                    <div
                      key={milestone.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{milestone.name}</p>
                          <Badge variant="outline">{milestone.status.replace("_", " ")}</Badge>
                        </div>
                        {milestone.description && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {milestone.description}
                          </p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                          {milestone.due_date && (
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {formatDate(milestone.due_date)}
                            </span>
                          )}
                          <span>
                            {milestone.completed_task_count}/{milestone.task_count} tasks
                          </span>
                        </div>
                        {milestone.task_count > 0 && (
                          <Progress
                            value={milestone.progress_percentage}
                            className="h-1 mt-2"
                          />
                        )}
                      </div>
                      <div className="flex items-center gap-1 ml-4">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => handleOpenEditMilestone(milestone)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleOpenDeleteMilestone(milestone)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No milestones yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="members" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Team Members</CardTitle>
                <CardDescription>
                  People working on this project
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setIsAddMemberOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Add Member
              </Button>
            </CardHeader>
            <CardContent>
              {members && members.length > 0 ? (
                <div className="space-y-3">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarImage src={member.user.avatar_url || undefined} />
                          <AvatarFallback>
                            {getInitials(
                              member.user.first_name,
                              member.user.last_name
                            )}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium">
                            {member.user.first_name} {member.user.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {member.user.email}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{member.role}</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleOpenRemoveMember(member)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-muted-foreground py-8">
                  No members yet
                </p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isAddMemberOpen} onOpenChange={setIsAddMemberOpen}>
        <DialogContent>
          <form onSubmit={handleAddMember}>
            <DialogHeader>
              <DialogTitle>Add Team Member</DialogTitle>
              <DialogDescription>
                Add a new member to this project
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">User</Label>
                <Select
                  value={addMemberData.user_id}
                  onValueChange={(value) =>
                    setAddMemberData({ ...addMemberData, user_id: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue placeholder="Select user" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableUsers?.map((user) => (
                      <SelectItem key={user.id} value={String(user.id)}>
                        {user.first_name} {user.last_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Role</Label>
                <Select
                  value={addMemberData.role}
                  onValueChange={(value) =>
                    setAddMemberData({ ...addMemberData, role: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="viewer">Viewer</SelectItem>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="lead">Lead</SelectItem>
                    <SelectItem value="manager">Manager</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddMemberOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!addMemberData.user_id || addMemberMutation.isPending}
              >
                {addMemberMutation.isPending ? "Adding..." : "Add Member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isRemoveMemberOpen} onOpenChange={setIsRemoveMemberOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove {selectedMember?.user.first_name}{" "}
              {selectedMember?.user.last_name} from this project? They will lose
              access to project tasks and resources.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveMember}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {removeMemberMutation.isPending ? "Removing..." : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isAddMilestoneOpen} onOpenChange={setIsAddMilestoneOpen}>
        <DialogContent>
          <form onSubmit={handleAddMilestone}>
            <DialogHeader>
              <DialogTitle>Add Milestone</DialogTitle>
              <DialogDescription>
                Create a new milestone for this project
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="milestone-name" className="text-right">
                  Name
                </Label>
                <Input
                  id="milestone-name"
                  value={milestoneFormData.name}
                  onChange={(e) =>
                    setMilestoneFormData({ ...milestoneFormData, name: e.target.value })
                  }
                  className="col-span-3"
                  required
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="milestone-description" className="text-right">
                  Description
                </Label>
                <Textarea
                  id="milestone-description"
                  value={milestoneFormData.description}
                  onChange={(e) =>
                    setMilestoneFormData({ ...milestoneFormData, description: e.target.value })
                  }
                  className="col-span-3"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Due Date</Label>
                <div className="col-span-3">
                  <DatePicker
                    value={milestoneFormData.due_date ? parseApiDate(milestoneFormData.due_date) : undefined}
                    onChange={(date) =>
                      setMilestoneFormData({
                        ...milestoneFormData,
                        due_date: date ? toApiDate(date) : "",
                      })
                    }
                    placeholder="Select due date"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Status</Label>
                <Select
                  value={milestoneFormData.status}
                  onValueChange={(value) =>
                    setMilestoneFormData({ ...milestoneFormData, status: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsAddMilestoneOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!milestoneFormData.name || createMilestoneMutation.isPending}
              >
                {createMilestoneMutation.isPending ? "Creating..." : "Create Milestone"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isEditMilestoneOpen} onOpenChange={setIsEditMilestoneOpen}>
        <DialogContent>
          <form onSubmit={handleEditMilestone}>
            <DialogHeader>
              <DialogTitle>Edit Milestone</DialogTitle>
              <DialogDescription>
                Update milestone details
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-milestone-name" className="text-right">
                  Name
                </Label>
                <Input
                  id="edit-milestone-name"
                  value={milestoneFormData.name}
                  onChange={(e) =>
                    setMilestoneFormData({ ...milestoneFormData, name: e.target.value })
                  }
                  className="col-span-3"
                  required
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label htmlFor="edit-milestone-description" className="text-right">
                  Description
                </Label>
                <Textarea
                  id="edit-milestone-description"
                  value={milestoneFormData.description}
                  onChange={(e) =>
                    setMilestoneFormData({ ...milestoneFormData, description: e.target.value })
                  }
                  className="col-span-3"
                />
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Due Date</Label>
                <div className="col-span-3">
                  <DatePicker
                    value={milestoneFormData.due_date ? parseApiDate(milestoneFormData.due_date) : undefined}
                    onChange={(date) =>
                      setMilestoneFormData({
                        ...milestoneFormData,
                        due_date: date ? toApiDate(date) : "",
                      })
                    }
                    placeholder="Select due date"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Status</Label>
                <Select
                  value={milestoneFormData.status}
                  onValueChange={(value) =>
                    setMilestoneFormData({ ...milestoneFormData, status: value })
                  }
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="open">Open</SelectItem>
                    <SelectItem value="in_progress">In Progress</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsEditMilestoneOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!milestoneFormData.name || updateMilestoneMutation.isPending}
              >
                {updateMilestoneMutation.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteMilestoneOpen} onOpenChange={setIsDeleteMilestoneOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Milestone</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{selectedMilestone?.name}"? This action
              cannot be undone. Tasks associated with this milestone will not be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteMilestone}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMilestoneMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
