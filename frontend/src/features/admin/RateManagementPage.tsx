import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format } from "date-fns";
import { MoreHorizontal, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { apiClient, ApiResponse } from "@/lib/api-client";

interface Rate {
  id: number;
  rate_type: string;
  hourly_rate: string;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
  employee: { id: number; first_name: string; last_name: string } | null;
  project: { id: number; name: string; key: string } | null;
}

interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
}

interface Project {
  id: number;
  name: string;
  key: string;
}

const RATE_TYPE_LABELS: Record<string, string> = {
  company_default: "Company Default",
  employee_default: "Employee Default",
  project_default: "Project Default",
  employee_project: "Employee-Project",
};

const RATE_TYPE_COLORS: Record<string, string> = {
  company_default: "bg-blue-100 text-blue-800",
  employee_default: "bg-purple-100 text-purple-800",
  project_default: "bg-green-100 text-green-800",
  employee_project: "bg-orange-100 text-orange-800",
};

export default function RateManagementPage() {
  const queryClient = useQueryClient();
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const { data: rates, isLoading } = useQuery({
    queryKey: ["rates"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<{ results: Rate[]; count: number }>>("/rates/");
      return response.data.data.results;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<{ results: User[]; count: number }>>("/users/");
      return response.data.data.results;
    },
  });

  const { data: projects } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<{ results: Project[]; count: number }>>("/projects/");
      return response.data.data.results;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: {
      rate_type: string;
      hourly_rate: string;
      effective_from: string;
      effective_to?: string;
      employee_id?: number;
      project_id?: number;
    }) => {
      const response = await apiClient.post<ApiResponse<Rate>>("/rates/", data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rates"] });
      setIsCreateOpen(false);
      toast.success("Rate created successfully");
    },
    onError: () => {
      toast.error("Failed to create rate");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/rates/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["rates"] });
      toast.success("Rate deleted successfully");
    },
    onError: () => {
      toast.error("Failed to delete rate");
    },
  });

  const filteredRates = rates?.filter((rate) => {
    return typeFilter === "all" || rate.rate_type === typeFilter;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Rate Management</h1>
          <p className="text-muted-foreground">Configure billing rates for your organization</p>
        </div>
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Add Rate
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add New Rate</DialogTitle>
              <DialogDescription>Configure a new billing rate</DialogDescription>
            </DialogHeader>
            <CreateRateForm
              onSubmit={(data) => createMutation.mutate(data)}
              isLoading={createMutation.isPending}
              users={users || []}
              projects={projects || []}
            />
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Rate Hierarchy</CardTitle>
          <CardDescription>
            Rates are applied in order: Employee-Project → Project Default → Employee Default → Company Default
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="company_default">Company Default</SelectItem>
                <SelectItem value="employee_default">Employee Default</SelectItem>
                <SelectItem value="project_default">Project Default</SelectItem>
                <SelectItem value="employee_project">Employee-Project</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Employee</TableHead>
                  <TableHead>Project</TableHead>
                  <TableHead className="text-right">Hourly Rate</TableHead>
                  <TableHead>Effective From</TableHead>
                  <TableHead>Effective To</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRates?.map((rate) => (
                  <TableRow key={rate.id}>
                    <TableCell>
                      <Badge className={RATE_TYPE_COLORS[rate.rate_type] || "bg-gray-100"}>
                        {RATE_TYPE_LABELS[rate.rate_type] || rate.rate_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {rate.employee ? (
                        <span>
                          {rate.employee.first_name} {rate.employee.last_name}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {rate.project ? (
                        <span>
                          <span className="font-medium">{rate.project.key}</span>{" "}
                          <span className="text-muted-foreground">{rate.project.name}</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      ${parseFloat(rate.hourly_rate).toFixed(2)}/hr
                    </TableCell>
                    <TableCell>{format(new Date(rate.effective_from), "MMM d, yyyy")}</TableCell>
                    <TableCell>
                      {rate.effective_to ? (
                        format(new Date(rate.effective_to), "MMM d, yyyy")
                      ) : (
                        <span className="text-muted-foreground">Ongoing</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={rate.is_active ? "default" : "secondary"}>
                        {rate.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => deleteMutation.mutate(rate.id)}
                            className="text-destructive"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredRates?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                      No rates configured. Add your first rate to get started.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CreateRateForm({
  onSubmit,
  isLoading,
  users,
  projects,
}: {
  onSubmit: (data: {
    rate_type: string;
    hourly_rate: string;
    effective_from: string;
    effective_to?: string;
    employee_id?: number;
    project_id?: number;
  }) => void;
  isLoading: boolean;
  users: User[];
  projects: Project[];
}) {
  const [formData, setFormData] = useState({
    rate_type: "company_default",
    hourly_rate: "",
    effective_from: format(new Date(), "yyyy-MM-dd"),
    effective_to: "",
    employee_id: "",
    project_id: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      rate_type: formData.rate_type,
      hourly_rate: formData.hourly_rate,
      effective_from: formData.effective_from,
      effective_to: formData.effective_to || undefined,
      employee_id: formData.employee_id ? parseInt(formData.employee_id) : undefined,
      project_id: formData.project_id ? parseInt(formData.project_id) : undefined,
    });
  };

  const showEmployee = ["employee_default", "employee_project"].includes(formData.rate_type);
  const showProject = ["project_default", "employee_project"].includes(formData.rate_type);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>Rate Type</Label>
        <Select
          value={formData.rate_type}
          onValueChange={(value) =>
            setFormData({ ...formData, rate_type: value, employee_id: "", project_id: "" })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="company_default">Company Default</SelectItem>
            <SelectItem value="employee_default">Employee Default</SelectItem>
            <SelectItem value="project_default">Project Default</SelectItem>
            <SelectItem value="employee_project">Employee-Project Specific</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {showEmployee && (
        <div className="space-y-2">
          <Label>Employee</Label>
          <Select
            value={formData.employee_id}
            onValueChange={(value) => setFormData({ ...formData, employee_id: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select employee" />
            </SelectTrigger>
            <SelectContent>
              {users.map((user) => (
                <SelectItem key={user.id} value={String(user.id)}>
                  {user.first_name} {user.last_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {showProject && (
        <div className="space-y-2">
          <Label>Project</Label>
          <Select
            value={formData.project_id}
            onValueChange={(value) => setFormData({ ...formData, project_id: value })}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              {projects.map((project) => (
                <SelectItem key={project.id} value={String(project.id)}>
                  {project.key} - {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="hourly_rate">Hourly Rate ($)</Label>
        <Input
          id="hourly_rate"
          type="number"
          step="0.01"
          min="0"
          value={formData.hourly_rate}
          onChange={(e) => setFormData({ ...formData, hourly_rate: e.target.value })}
          placeholder="0.00"
          required
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="effective_from">Effective From</Label>
          <Input
            id="effective_from"
            type="date"
            value={formData.effective_from}
            onChange={(e) => setFormData({ ...formData, effective_from: e.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="effective_to">Effective To (Optional)</Label>
          <Input
            id="effective_to"
            type="date"
            value={formData.effective_to}
            onChange={(e) => setFormData({ ...formData, effective_to: e.target.value })}
          />
        </div>
      </div>

      <DialogFooter>
        <Button type="submit" disabled={isLoading}>
          {isLoading ? "Creating..." : "Create Rate"}
        </Button>
      </DialogFooter>
    </form>
  );
}
