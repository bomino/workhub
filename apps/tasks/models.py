from django.db import models
from django.utils import timezone

from core.models import SoftDeleteModel


class Tag(models.Model):
    company = models.ForeignKey(
        'companies.Company',
        on_delete=models.CASCADE,
        related_name='tags'
    )
    name = models.CharField(max_length=50)
    color = models.CharField(max_length=7, default='#6366f1')

    class Meta:
        db_table = 'tags'
        unique_together = [['company', 'name']]
        ordering = ['name']

    def __str__(self):
        return self.name


class Task(SoftDeleteModel):
    class TaskType(models.TextChoices):
        TASK = 'task', 'Task'
        BUG = 'bug', 'Bug'
        FEATURE = 'feature', 'Feature'
        STORY = 'story', 'Story'
        EPIC = 'epic', 'Epic'

    class Status(models.TextChoices):
        BACKLOG = 'backlog', 'Backlog'
        TODO = 'todo', 'To Do'
        IN_PROGRESS = 'in_progress', 'In Progress'
        IN_REVIEW = 'in_review', 'In Review'
        DONE = 'done', 'Done'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        CRITICAL = 'critical', 'Critical'

    project = models.ForeignKey(
        'projects.Project',
        on_delete=models.CASCADE,
        related_name='tasks'
    )
    task_number = models.IntegerField()
    title = models.CharField(max_length=500)
    description = models.TextField(blank=True)

    task_type = models.CharField(
        max_length=20,
        choices=TaskType.choices,
        default=TaskType.TASK
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.TODO
    )
    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )

    assignee = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='assigned_tasks'
    )
    reporter = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        related_name='reported_tasks'
    )
    parent_task = models.ForeignKey(
        'self',
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='subtasks'
    )
    milestone = models.ForeignKey(
        'projects.Milestone',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='tasks'
    )

    due_date = models.DateField(null=True, blank=True)
    estimated_hours = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True
    )
    actual_hours = models.DecimalField(
        max_digits=6,
        decimal_places=2,
        null=True,
        blank=True
    )
    story_points = models.IntegerField(null=True, blank=True)

    position = models.IntegerField(default=0)
    is_blocked = models.BooleanField(default=False)
    blocked_reason = models.TextField(blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    watchers = models.ManyToManyField(
        'users.User',
        through='TaskWatcher',
        related_name='watched_tasks'
    )
    tags = models.ManyToManyField(
        Tag,
        through='TaskTag',
        related_name='tasks'
    )

    class Meta:
        db_table = 'tasks'
        unique_together = [['project', 'task_number']]
        ordering = ['position', '-created_at']

    def __str__(self):
        return f"{self.task_key} - {self.title}"

    def save(self, *args, **kwargs):
        if not self.task_number:
            self.task_number = self.project.get_next_task_number()
        super().save(*args, **kwargs)

    @property
    def task_key(self):
        return f"{self.project.key}-{self.task_number}"

    @property
    def is_overdue(self):
        if self.due_date and self.status != self.Status.DONE:
            return self.due_date < timezone.now().date()
        return False

    @property
    def subtask_count(self):
        return self.subtasks.count()

    @property
    def completed_subtask_count(self):
        return self.subtasks.filter(status=self.Status.DONE).count()


class TaskDependency(models.Model):
    class DependencyType(models.TextChoices):
        FINISH_TO_START = 'finish_to_start', 'Finish to Start'
        START_TO_START = 'start_to_start', 'Start to Start'
        FINISH_TO_FINISH = 'finish_to_finish', 'Finish to Finish'
        START_TO_FINISH = 'start_to_finish', 'Start to Finish'

    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='dependencies'
    )
    depends_on = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='dependents'
    )
    dependency_type = models.CharField(
        max_length=20,
        choices=DependencyType.choices,
        default=DependencyType.FINISH_TO_START
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'task_dependencies'
        unique_together = [['task', 'depends_on']]

    def __str__(self):
        return f"{self.task.task_key} depends on {self.depends_on.task_key}"


class TaskWatcher(models.Model):
    task = models.ForeignKey(Task, on_delete=models.CASCADE)
    user = models.ForeignKey('users.User', on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'task_watchers'
        unique_together = [['task', 'user']]


class TaskTag(models.Model):
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='task_tags'
    )
    tag = models.ForeignKey(
        Tag,
        on_delete=models.CASCADE,
        related_name='tagged_tasks'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'task_tags'
        unique_together = [['task', 'tag']]


class TaskChecklist(models.Model):
    task = models.ForeignKey(
        Task,
        on_delete=models.CASCADE,
        related_name='checklists'
    )
    title = models.CharField(max_length=500)
    is_completed = models.BooleanField(default=False)
    position = models.IntegerField(default=0)
    completed_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'task_checklists'
        ordering = ['position', 'created_at']

    def __str__(self):
        return self.title
