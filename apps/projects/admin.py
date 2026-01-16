from django.contrib import admin
from .models import Project, ProjectMember, Milestone


class ProjectMemberInline(admin.TabularInline):
    model = ProjectMember
    extra = 0


class MilestoneInline(admin.TabularInline):
    model = Milestone
    extra = 0


@admin.register(Project)
class ProjectAdmin(admin.ModelAdmin):
    list_display = ['key', 'name', 'company', 'owner', 'status', 'priority', 'created_at']
    list_filter = ['status', 'priority', 'visibility', 'company']
    search_fields = ['name', 'key', 'description']
    inlines = [ProjectMemberInline, MilestoneInline]


@admin.register(Milestone)
class MilestoneAdmin(admin.ModelAdmin):
    list_display = ['name', 'project', 'status', 'due_date']
    list_filter = ['status', 'project']
    search_fields = ['name', 'description']
