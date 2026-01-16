from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal

from core.models import SoftDeleteModel


class Project(SoftDeleteModel):
    class Status(models.TextChoices):
        PLANNING = 'planning', 'Planning'
        ACTIVE = 'active', 'Active'
        ON_HOLD = 'on_hold', 'On Hold'
        COMPLETED = 'completed', 'Completed'
        ARCHIVED = 'archived', 'Archived'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        CRITICAL = 'critical', 'Critical'

    class Visibility(models.TextChoices):
        PRIVATE = 'private', 'Private'
        TEAM = 'team', 'Team'
        COMPANY = 'company', 'Company'

    company = models.ForeignKey(
        'companies.Company',
        on_delete=models.CASCADE,
        related_name='projects'
    )
    name = models.CharField(max_length=255)
    key = models.CharField(max_length=10)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='owned_projects'
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PLANNING
    )
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )
    visibility = models.CharField(
        max_length=20,
        choices=Visibility.choices,
        default=Visibility.TEAM
    )
    color = models.CharField(max_length=7, default='#6366f1')
    icon = models.CharField(max_length=50, blank=True)

    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)

    budget_hours = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))]
    )
    budget_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))]
    )
    default_hourly_rate = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal('0.00'))]
    )

    task_counter = models.IntegerField(default=0)

    members = models.ManyToManyField(
        'users.User',
        through='ProjectMember',
        related_name='projects'
    )

    class Meta:
        db_table = 'projects'
        unique_together = [['company', 'key']]
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.key} - {self.name}"

    def get_next_task_number(self):
        self.task_counter += 1
        self.save(update_fields=['task_counter'])
        return self.task_counter

    @property
    def total_hours_logged(self):
        from apps.timeentries.models import TimeEntry
        result = TimeEntry.objects.filter(project=self).aggregate(
            total=models.Sum('hours')
        )
        return result['total'] or Decimal('0.00')

    @property
    def total_amount_logged(self):
        from apps.timeentries.models import TimeEntry
        result = TimeEntry.objects.filter(project=self, is_billable=True).aggregate(
            total=models.Sum(models.F('hours') * models.F('billing_rate'))
        )
        return result['total'] or Decimal('0.00')


class ProjectMember(models.Model):
    class Role(models.TextChoices):
        VIEWER = 'viewer', 'Viewer'
        MEMBER = 'member', 'Member'
        LEAD = 'lead', 'Lead'
        MANAGER = 'manager', 'Manager'

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='project_members'
    )
    user = models.ForeignKey(
        'users.User',
        on_delete=models.CASCADE,
        related_name='project_memberships'
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.MEMBER
    )
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'project_members'
        unique_together = [['project', 'user']]

    def __str__(self):
        return f"{self.user} - {self.project} ({self.role})"


class Milestone(SoftDeleteModel):
    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED = 'completed', 'Completed'

    project = models.ForeignKey(
        Project,
        on_delete=models.CASCADE,
        related_name='milestones'
    )
    name = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN
    )
    position = models.IntegerField(default=0)

    class Meta:
        db_table = 'milestones'
        ordering = ['position', 'due_date']

    def __str__(self):
        return f"{self.project.key} - {self.name}"

    @property
    def task_count(self):
        return self.tasks.count()

    @property
    def completed_task_count(self):
        return self.tasks.filter(status='done').count()

    @property
    def progress_percentage(self):
        total = self.task_count
        if total == 0:
            return 0
        return int((self.completed_task_count / total) * 100)
