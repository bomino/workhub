from django.db import models
from rest_framework import serializers

from apps.users.serializers import UserListSerializer
from apps.projects.serializers import ProjectListSerializer
from .models import Task, TaskDependency, TaskWatcher, TaskChecklist, Tag, TaskTag


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ['id', 'name', 'color']


class TaskChecklistSerializer(serializers.ModelSerializer):
    completed_by = UserListSerializer(read_only=True)

    class Meta:
        model = TaskChecklist
        fields = ['id', 'title', 'is_completed', 'position', 'completed_by', 'completed_at', 'created_at']
        read_only_fields = ['id', 'completed_by', 'completed_at', 'created_at']


class TaskDependencySerializer(serializers.ModelSerializer):
    depends_on_task_key = serializers.ReadOnlyField(source='depends_on.task_key')
    depends_on_title = serializers.ReadOnlyField(source='depends_on.title')
    depends_on_status = serializers.ReadOnlyField(source='depends_on.status')

    class Meta:
        model = TaskDependency
        fields = ['id', 'depends_on', 'depends_on_task_key', 'depends_on_title', 'depends_on_status', 'dependency_type', 'created_at']
        read_only_fields = ['id', 'created_at']


class TaskListSerializer(serializers.ModelSerializer):
    task_key = serializers.ReadOnlyField()
    project = ProjectListSerializer(read_only=True)
    assignee = UserListSerializer(read_only=True)
    tags = serializers.SerializerMethodField()
    is_overdue = serializers.ReadOnlyField()
    subtask_count = serializers.ReadOnlyField()
    completed_subtask_count = serializers.ReadOnlyField()

    class Meta:
        model = Task
        fields = [
            'id', 'task_key', 'project', 'title', 'task_type', 'status', 'priority',
            'assignee', 'due_date', 'estimated_hours', 'position',
            'is_blocked', 'is_overdue', 'tags',
            'subtask_count', 'completed_subtask_count', 'created_at',
        ]

    def get_tags(self, obj):
        return TagSerializer(
            Tag.objects.filter(tagged_tasks__task=obj),
            many=True
        ).data


class TaskSerializer(serializers.ModelSerializer):
    task_key = serializers.ReadOnlyField()
    project = ProjectListSerializer(read_only=True)
    assignee = UserListSerializer(read_only=True)
    assignee_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    reporter = UserListSerializer(read_only=True)
    reporter_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)
    parent_task_key = serializers.ReadOnlyField(source='parent_task.task_key')
    tags = serializers.SerializerMethodField()
    checklists = TaskChecklistSerializer(many=True, read_only=True)
    dependencies = TaskDependencySerializer(many=True, read_only=True)
    is_overdue = serializers.ReadOnlyField()
    subtask_count = serializers.ReadOnlyField()
    completed_subtask_count = serializers.ReadOnlyField()
    watcher_count = serializers.SerializerMethodField()
    is_watching = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = [
            'id', 'task_key', 'project', 'title', 'description',
            'task_type', 'status', 'priority',
            'assignee', 'assignee_id', 'reporter', 'reporter_id',
            'parent_task', 'parent_task_key', 'milestone',
            'due_date', 'estimated_hours', 'actual_hours', 'story_points',
            'position', 'is_blocked', 'blocked_reason', 'completed_at',
            'tags', 'checklists', 'dependencies',
            'is_overdue', 'subtask_count', 'completed_subtask_count',
            'watcher_count', 'is_watching',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'task_key', 'completed_at', 'created_at', 'updated_at']

    def get_tags(self, obj):
        return TagSerializer(
            Tag.objects.filter(tagged_tasks__task=obj),
            many=True
        ).data

    def get_watcher_count(self, obj):
        return obj.watchers.count()

    def get_is_watching(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.watchers.filter(id=request.user.id).exists()
        return False


class TaskCreateSerializer(serializers.ModelSerializer):
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = Task
        fields = [
            'project', 'title', 'description', 'task_type', 'status', 'priority',
            'assignee', 'parent_task', 'milestone',
            'due_date', 'estimated_hours', 'story_points', 'position',
            'tag_ids',
        ]

    def create(self, validated_data):
        tag_ids = validated_data.pop('tag_ids', [])
        validated_data['reporter'] = self.context['request'].user

        if 'position' not in validated_data:
            max_position = Task.objects.filter(
                project=validated_data['project'],
                status=validated_data.get('status', Task.Status.TODO)
            ).aggregate(models.Max('position'))['position__max'] or 0
            validated_data['position'] = max_position + 1

        task = super().create(validated_data)

        for tag_id in tag_ids:
            TaskTag.objects.create(task=task, tag_id=tag_id)

        return task


class TaskUpdateSerializer(serializers.ModelSerializer):
    tag_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
    )

    class Meta:
        model = Task
        fields = [
            'title', 'description', 'task_type', 'status', 'priority',
            'assignee', 'parent_task', 'milestone',
            'due_date', 'estimated_hours', 'actual_hours', 'story_points',
            'position', 'is_blocked', 'blocked_reason',
            'tag_ids',
        ]

    def update(self, instance, validated_data):
        from django.utils import timezone

        tag_ids = validated_data.pop('tag_ids', None)

        old_status = instance.status
        new_status = validated_data.get('status', old_status)
        if new_status == Task.Status.DONE and old_status != Task.Status.DONE:
            validated_data['completed_at'] = timezone.now()
        elif new_status != Task.Status.DONE and old_status == Task.Status.DONE:
            validated_data['completed_at'] = None

        task = super().update(instance, validated_data)

        if tag_ids is not None:
            TaskTag.objects.filter(task=task).delete()
            for tag_id in tag_ids:
                TaskTag.objects.create(task=task, tag_id=tag_id)

        return task


class TaskStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Task.Status.choices)
    position = serializers.IntegerField(required=False)


class TaskAssignSerializer(serializers.Serializer):
    assignee_id = serializers.IntegerField(allow_null=True)


class BulkTaskUpdateSerializer(serializers.Serializer):
    task_ids = serializers.ListField(child=serializers.IntegerField())
    status = serializers.ChoiceField(choices=Task.Status.choices, required=False)
    priority = serializers.ChoiceField(choices=Task.Priority.choices, required=False)
    assignee_id = serializers.IntegerField(required=False, allow_null=True)
    milestone_id = serializers.IntegerField(required=False, allow_null=True)


class SubtaskSerializer(serializers.ModelSerializer):
    task_key = serializers.ReadOnlyField()
    assignee = UserListSerializer(read_only=True)

    class Meta:
        model = Task
        fields = [
            'id', 'task_key', 'title', 'status', 'priority',
            'assignee', 'due_date', 'position', 'created_at',
        ]
