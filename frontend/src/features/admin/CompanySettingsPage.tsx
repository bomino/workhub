import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Building2, Clock, DollarSign } from "lucide-react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { apiClient, ApiResponse } from "@/lib/api-client";
import { useAuthStore } from "@/lib/auth";

interface Company {
  id: number;
  name: string;
  slug: string;
  logo_url: string;
  timezone: string;
  week_start_day: number;
  default_hourly_rate: string;
  is_active: boolean;
}

interface CompanySettings {
  require_timesheet_approval: boolean;
  allow_future_time_entries: boolean;
  max_hours_per_day: string;
  default_billable: boolean;
  fiscal_year_start_month: number;
  overtime_threshold_weekly: string;
  overtime_multiplier: string;
}

const TIMEZONES = [
  { value: "UTC", label: "UTC" },
  { value: "America/New_York", label: "Eastern Time (US)" },
  { value: "America/Chicago", label: "Central Time (US)" },
  { value: "America/Denver", label: "Mountain Time (US)" },
  { value: "America/Los_Angeles", label: "Pacific Time (US)" },
  { value: "Europe/London", label: "London" },
  { value: "Europe/Paris", label: "Paris" },
  { value: "Asia/Tokyo", label: "Tokyo" },
  { value: "Asia/Dubai", label: "Dubai" },
  { value: "Australia/Sydney", label: "Sydney" },
];

const WEEK_DAYS = [
  { value: 0, label: "Sunday" },
  { value: 1, label: "Monday" },
  { value: 6, label: "Saturday" },
];

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

export default function CompanySettingsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const companyId = user?.company?.id;

  const { data: company, isLoading: loadingCompany } = useQuery({
    queryKey: ["company", companyId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Company>>(
        `/companies/${companyId}/`
      );
      return response.data.data;
    },
    enabled: !!companyId,
  });

  const { data: settings, isLoading: loadingSettings } = useQuery({
    queryKey: ["company", companyId, "settings"],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<CompanySettings>>(
        `/companies/${companyId}/settings/`
      );
      return response.data.data;
    },
    enabled: !!companyId,
  });

  const [companyForm, setCompanyForm] = useState<Partial<Company>>({});
  const [settingsForm, setSettingsForm] = useState<Partial<CompanySettings>>({});

  useEffect(() => {
    if (company) {
      setCompanyForm({
        name: company.name,
        timezone: company.timezone,
        week_start_day: company.week_start_day,
        default_hourly_rate: company.default_hourly_rate,
      });
    }
  }, [company]);

  useEffect(() => {
    if (settings) {
      setSettingsForm(settings);
    }
  }, [settings]);

  const updateCompanyMutation = useMutation({
    mutationFn: async (data: Partial<Company>) => {
      const response = await apiClient.patch<ApiResponse<Company>>(
        `/companies/${companyId}/`,
        data
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company"] });
      toast.success("Company settings updated");
    },
    onError: () => {
      toast.error("Failed to update company settings");
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<CompanySettings>) => {
      const response = await apiClient.put<ApiResponse<CompanySettings>>(
        `/companies/${companyId}/settings/`,
        data
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["company", companyId, "settings"] });
      toast.success("Settings updated");
    },
    onError: () => {
      toast.error("Failed to update settings");
    },
  });

  if (!companyId) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-muted-foreground">No company associated with your account</p>
      </div>
    );
  }

  const isLoading = loadingCompany || loadingSettings;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Company Settings</h1>
        <p className="text-muted-foreground">
          Configure your organization's settings and preferences
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              General Information
            </CardTitle>
            <CardDescription>Basic company information</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="name">Company Name</Label>
                  <Input
                    id="name"
                    value={companyForm.name || ""}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, name: e.target.value })
                    }
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Timezone</Label>
                    <Select
                      value={companyForm.timezone}
                      onValueChange={(value) =>
                        setCompanyForm({ ...companyForm, timezone: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {TIMEZONES.map((tz) => (
                          <SelectItem key={tz.value} value={tz.value}>
                            {tz.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Week Starts On</Label>
                    <Select
                      value={String(companyForm.week_start_day)}
                      onValueChange={(value) =>
                        setCompanyForm({ ...companyForm, week_start_day: parseInt(value) })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {WEEK_DAYS.map((day) => (
                          <SelectItem key={day.value} value={String(day.value)}>
                            {day.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="default_rate">Default Hourly Rate ($)</Label>
                  <Input
                    id="default_rate"
                    type="number"
                    step="0.01"
                    min="0"
                    value={companyForm.default_hourly_rate || ""}
                    onChange={(e) =>
                      setCompanyForm({ ...companyForm, default_hourly_rate: e.target.value })
                    }
                  />
                </div>
                <Button
                  onClick={() => updateCompanyMutation.mutate(companyForm)}
                  disabled={updateCompanyMutation.isPending}
                >
                  {updateCompanyMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Time Tracking Settings
            </CardTitle>
            <CardDescription>Configure time entry rules</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Require Timesheet Approval</Label>
                    <p className="text-sm text-muted-foreground">
                      Timesheets must be approved by a manager before being finalized
                    </p>
                  </div>
                  <Switch
                    checked={settingsForm.require_timesheet_approval}
                    onCheckedChange={(checked: boolean) =>
                      setSettingsForm({ ...settingsForm, require_timesheet_approval: checked })
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Allow Future Time Entries</Label>
                    <p className="text-sm text-muted-foreground">
                      Allow users to log time for future dates
                    </p>
                  </div>
                  <Switch
                    checked={settingsForm.allow_future_time_entries}
                    onCheckedChange={(checked: boolean) =>
                      setSettingsForm({ ...settingsForm, allow_future_time_entries: checked })
                    }
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Default to Billable</Label>
                    <p className="text-sm text-muted-foreground">
                      New time entries are billable by default
                    </p>
                  </div>
                  <Switch
                    checked={settingsForm.default_billable}
                    onCheckedChange={(checked: boolean) =>
                      setSettingsForm({ ...settingsForm, default_billable: checked })
                    }
                  />
                </div>
                <Separator />
                <div className="space-y-2">
                  <Label htmlFor="max_hours">Maximum Hours Per Day</Label>
                  <Input
                    id="max_hours"
                    type="number"
                    step="0.5"
                    min="1"
                    max="24"
                    value={settingsForm.max_hours_per_day || ""}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, max_hours_per_day: e.target.value })
                    }
                    className="w-32"
                  />
                </div>
                <Button
                  onClick={() => updateSettingsMutation.mutate(settingsForm)}
                  disabled={updateSettingsMutation.isPending}
                >
                  {updateSettingsMutation.isPending ? "Saving..." : "Save Settings"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              Overtime & Fiscal Settings
            </CardTitle>
            <CardDescription>Configure overtime and fiscal year settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="overtime_threshold">Weekly Overtime Threshold (hours)</Label>
                    <Input
                      id="overtime_threshold"
                      type="number"
                      step="0.5"
                      min="0"
                      value={settingsForm.overtime_threshold_weekly || ""}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          overtime_threshold_weekly: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="overtime_multiplier">Overtime Multiplier</Label>
                    <Input
                      id="overtime_multiplier"
                      type="number"
                      step="0.1"
                      min="1"
                      value={settingsForm.overtime_multiplier || ""}
                      onChange={(e) =>
                        setSettingsForm({
                          ...settingsForm,
                          overtime_multiplier: e.target.value,
                        })
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      e.g., 1.5 = time and a half
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Fiscal Year Start Month</Label>
                  <Select
                    value={String(settingsForm.fiscal_year_start_month)}
                    onValueChange={(value) =>
                      setSettingsForm({
                        ...settingsForm,
                        fiscal_year_start_month: parseInt(value),
                      })
                    }
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map((month) => (
                        <SelectItem key={month.value} value={String(month.value)}>
                          {month.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={() => updateSettingsMutation.mutate(settingsForm)}
                  disabled={updateSettingsMutation.isPending}
                >
                  {updateSettingsMutation.isPending ? "Saving..." : "Save Settings"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
