from django.contrib import admin
from .models import Task, TaskDependency, TaskWatcher, TaskChecklist, Tag, TaskTag


@admin.register(Tag)
class TagAdmin(admin.ModelAdmin):
    list_display = ['name', 'company', 'color']
    list_filter = ['company']
    search_fields = ['name']


class TaskChecklistInline(admin.TabularInline):
    model = TaskChecklist
    extra = 0


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ['task_key', 'title', 'project', 'status', 'priority', 'assignee', 'due_date']
    list_filter = ['status', 'priority', 'task_type', 'project']
    search_fields = ['title', 'description']
    inlines = [TaskChecklistInline]

    def task_key(self, obj):
        return obj.task_key
    task_key.short_description = 'Key'


@admin.register(TaskDependency)
class TaskDependencyAdmin(admin.ModelAdmin):
    list_display = ['task', 'depends_on', 'dependency_type']
    list_filter = ['dependency_type']
