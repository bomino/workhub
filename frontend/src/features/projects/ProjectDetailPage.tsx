import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Users, Calendar, Clock } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse, PaginatedResponse } from "@/lib/api-client";
import { formatDate, getInitials } from "@/lib/utils";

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

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();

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
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<ProjectMember>>
      >(`/projects/${id}/members/`);
      return response.data.data.results;
    },
  });

  const { data: milestones } = useQuery({
    queryKey: ["project", id, "milestones"],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Milestone>>
      >(`/projects/${id}/milestones/`);
      return response.data.data.results;
    },
  });

  const { data: tasks } = useQuery({
    queryKey: ["tasks", { project: id }],
    queryFn: async () => {
      const response = await apiClient.get<
        ApiResponse<PaginatedResponse<Task>>
      >("/tasks/", { params: { project: id } });
      return response.data.data.results;
    },
  });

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
        <Button>Edit Project</Button>
      </div>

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
            <CardHeader>
              <CardTitle>Milestones</CardTitle>
              <CardDescription>
                Project milestones and deadlines
              </CardDescription>
            </CardHeader>
            <CardContent>
              {milestones && milestones.length > 0 ? (
                <div className="space-y-3">
                  {milestones.map((milestone) => (
                    <div
                      key={milestone.id}
                      className="flex items-center justify-between rounded-lg border p-3"
                    >
                      <div>
                        <p className="font-medium">{milestone.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {milestone.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {milestone.due_date && (
                          <span className="text-sm text-muted-foreground">
                            {formatDate(milestone.due_date)}
                          </span>
                        )}
                        <Badge>{milestone.status}</Badge>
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
            <CardHeader>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>
                People working on this project
              </CardDescription>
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
                      <Badge variant="outline">{member.role}</Badge>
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
    </div>
  );
}
