from django.db import models
from django.db.models import Q
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.models import User
from .models import Task, TaskDependency, TaskWatcher, TaskChecklist, Tag
from .serializers import (
    TaskSerializer,
    TaskListSerializer,
    TaskCreateSerializer,
    TaskUpdateSerializer,
    TaskStatusUpdateSerializer,
    TaskAssignSerializer,
    BulkTaskUpdateSerializer,
    TaskDependencySerializer,
    TaskChecklistSerializer,
    SubtaskSerializer,
    TagSerializer,
)


class TaskFilter(filters.FilterSet):
    project = filters.NumberFilter(field_name='project_id')
    status = filters.ChoiceFilter(choices=Task.Status.choices)
    priority = filters.ChoiceFilter(choices=Task.Priority.choices)
    task_type = filters.ChoiceFilter(choices=Task.TaskType.choices)
    assignee = filters.NumberFilter(field_name='assignee_id')
    reporter = filters.NumberFilter(field_name='reporter_id')
    milestone = filters.NumberFilter(field_name='milestone_id')
    due_date_from = filters.DateFilter(field_name='due_date', lookup_expr='gte')
    due_date_to = filters.DateFilter(field_name='due_date', lookup_expr='lte')
    is_overdue = filters.BooleanFilter(method='filter_overdue')
    search = filters.CharFilter(method='search_filter')

    class Meta:
        model = Task
        fields = ['project', 'status', 'priority', 'task_type', 'assignee', 'reporter', 'milestone', 'is_blocked']

    def filter_overdue(self, queryset, name, value):
        today = timezone.now().date()
        if value:
            return queryset.filter(due_date__lt=today).exclude(status=Task.Status.DONE)
        return queryset.exclude(due_date__lt=today) | queryset.filter(status=Task.Status.DONE)

    def search_filter(self, queryset, name, value):
        return queryset.filter(
            Q(title__icontains=value) |
            Q(description__icontains=value)
        )


class TaskViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filterset_class = TaskFilter
    search_fields = ['title', 'description']
    ordering_fields = ['title', 'created_at', 'due_date', 'priority', 'status', 'position']
    ordering = ['position', '-created_at']

    def get_queryset(self):
        user = self.request.user
        queryset = Task.objects.select_related(
            'project', 'assignee', 'reporter', 'parent_task', 'milestone'
        ).filter(project__deleted_at__isnull=True)

        if not user.company:
            return queryset.none()

        if user.role == 'admin':
            return queryset.filter(project__company=user.company)

        return queryset.filter(
            Q(project__owner=user) |
            Q(project__members=user) |
            Q(project__visibility='company'),
            project__company=user.company
        ).distinct()

    def get_serializer_class(self):
        if self.action == 'create':
            return TaskCreateSerializer
        if self.action in ['update', 'partial_update']:
            return TaskUpdateSerializer
        if self.action == 'list':
            return TaskListSerializer
        return TaskSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        page = self.paginate_queryset(queryset)
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        task = serializer.save()
        return Response(
            {'success': True, 'data': TaskSerializer(task, context={'request': request}).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': TaskSerializer(instance, context={'request': request}).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['put'])
    def status(self, request, pk=None):
        task = self.get_object()
        serializer = TaskStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        old_status = task.status
        new_status = serializer.validated_data['status']
        new_position = serializer.validated_data.get('position')

        if new_status == Task.Status.DONE:
            incomplete_deps = task.dependencies.exclude(depends_on__status=Task.Status.DONE)
            if incomplete_deps.exists():
                return Response(
                    {'success': False, 'error': {'code': 'BIZ_005', 'message': 'Cannot complete task with incomplete dependencies'}},
                    status=status.HTTP_400_BAD_REQUEST
                )

        task.status = new_status

        if new_status == Task.Status.DONE and old_status != Task.Status.DONE:
            task.completed_at = timezone.now()
        elif new_status != Task.Status.DONE and old_status == Task.Status.DONE:
            task.completed_at = None

        if new_position is not None:
            task.position = new_position

        task.save()

        return Response({'success': True, 'data': TaskSerializer(task, context={'request': request}).data})

    @action(detail=True, methods=['put'])
    def assign(self, request, pk=None):
        task = self.get_object()
        serializer = TaskAssignSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        assignee_id = serializer.validated_data['assignee_id']

        if assignee_id:
            try:
                user = User.objects.get(id=assignee_id, is_active=True)
                task.assignee = user
            except User.DoesNotExist:
                return Response(
                    {'success': False, 'error': {'code': 'NOT_004', 'message': 'User not found'}},
                    status=status.HTTP_404_NOT_FOUND
                )
        else:
            task.assignee = None

        task.save(update_fields=['assignee'])

        return Response({'success': True, 'data': TaskSerializer(task, context={'request': request}).data})

    @action(detail=True, methods=['get', 'post'])
    def subtasks(self, request, pk=None):
        task = self.get_object()

        if request.method == 'GET':
            subtasks = Task.objects.filter(parent_task=task)
            serializer = SubtaskSerializer(subtasks, many=True)
            return Response({'success': True, 'data': serializer.data})

        data = {**request.data, 'project': task.project_id, 'parent_task': task.id}
        serializer = TaskCreateSerializer(data=data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        subtask = serializer.save()
        return Response(
            {'success': True, 'data': TaskSerializer(subtask, context={'request': request}).data},
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['get', 'post'])
    def dependencies(self, request, pk=None):
        task = self.get_object()

        if request.method == 'GET':
            dependencies = TaskDependency.objects.filter(task=task).select_related('depends_on')
            serializer = TaskDependencySerializer(dependencies, many=True)
            return Response({'success': True, 'data': serializer.data})

        depends_on_id = request.data.get('depends_on')

        if not depends_on_id:
            return Response(
                {'success': False, 'error': {'code': 'VAL_001', 'message': 'depends_on is required'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        if int(depends_on_id) == task.id:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_002', 'message': 'A task cannot depend on itself'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            depends_on = Task.objects.get(id=depends_on_id)
        except Task.DoesNotExist:
            return Response(
                {'success': False, 'error': {'code': 'NOT_005', 'message': 'Task not found'}},
                status=status.HTTP_404_NOT_FOUND
            )

        if self._would_create_cycle(task, depends_on):
            return Response(
                {'success': False, 'error': {'code': 'BIZ_002', 'message': 'This would create a circular dependency'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        dependency, created = TaskDependency.objects.get_or_create(
            task=task,
            depends_on=depends_on,
            defaults={'dependency_type': request.data.get('dependency_type', TaskDependency.DependencyType.FINISH_TO_START)}
        )

        if not created:
            return Response(
                {'success': False, 'error': {'code': 'VAL_004', 'message': 'Dependency already exists'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        return Response(
            {'success': True, 'data': TaskDependencySerializer(dependency).data},
            status=status.HTTP_201_CREATED
        )

    def _would_create_cycle(self, task, depends_on, visited=None):
        if visited is None:
            visited = set()

        if depends_on.id in visited:
            return True

        if depends_on.id == task.id:
            return True

        visited.add(depends_on.id)

        for dep in TaskDependency.objects.filter(task=depends_on):
            if self._would_create_cycle(task, dep.depends_on, visited):
                return True

        return False

    @action(detail=True, methods=['delete'], url_path='dependencies/(?P<dep_id>[^/.]+)')
    def remove_dependency(self, request, pk=None, dep_id=None):
        task = self.get_object()

        try:
            dependency = TaskDependency.objects.get(id=dep_id, task=task)
        except TaskDependency.DoesNotExist:
            return Response(
                {'success': False, 'error': {'code': 'NOT_001', 'message': 'Dependency not found'}},
                status=status.HTTP_404_NOT_FOUND
            )

        dependency.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['post'])
    def watch(self, request, pk=None):
        task = self.get_object()
        TaskWatcher.objects.get_or_create(task=task, user=request.user)
        return Response({'success': True, 'data': {'is_watching': True}})

    @action(detail=True, methods=['delete'])
    def unwatch(self, request, pk=None):
        task = self.get_object()
        TaskWatcher.objects.filter(task=task, user=request.user).delete()
        return Response({'success': True, 'data': {'is_watching': False}})

    @action(detail=False, methods=['post'])
    def bulk(self, request):
        serializer = BulkTaskUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        task_ids = serializer.validated_data['task_ids']
        tasks = Task.objects.filter(id__in=task_ids)

        update_fields = []
        if 'status' in serializer.validated_data:
            tasks.update(status=serializer.validated_data['status'])
            update_fields.append('status')
        if 'priority' in serializer.validated_data:
            tasks.update(priority=serializer.validated_data['priority'])
            update_fields.append('priority')
        if 'assignee_id' in serializer.validated_data:
            tasks.update(assignee_id=serializer.validated_data['assignee_id'])
            update_fields.append('assignee')
        if 'milestone_id' in serializer.validated_data:
            tasks.update(milestone_id=serializer.validated_data['milestone_id'])
            update_fields.append('milestone')

        return Response({
            'success': True,
            'data': {'updated_count': tasks.count(), 'updated_fields': update_fields}
        })


class TaskChecklistViewSet(viewsets.ModelViewSet):
    serializer_class = TaskChecklistSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        task_id = self.kwargs.get('task_pk')
        return TaskChecklist.objects.filter(task_id=task_id)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        task_id = self.kwargs.get('task_pk')
        data = {**request.data, 'task': task_id}

        max_position = TaskChecklist.objects.filter(task_id=task_id).aggregate(
            models.Max('position')
        )['position__max'] or 0
        data['position'] = max_position + 1

        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        checklist = serializer.save(task_id=task_id)
        return Response(
            {'success': True, 'data': self.get_serializer(checklist).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        was_completed = instance.is_completed
        serializer = self.get_serializer(instance, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        if serializer.validated_data.get('is_completed') and not was_completed:
            instance.completed_by = request.user
            instance.completed_at = timezone.now()
        elif not serializer.validated_data.get('is_completed', True) and was_completed:
            instance.completed_by = None
            instance.completed_at = None

        self.perform_update(serializer)
        instance.save()

        return Response({'success': True, 'data': self.get_serializer(instance).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)


class TagViewSet(viewsets.ModelViewSet):
    serializer_class = TagSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.company:
            return Tag.objects.filter(company=user.company)
        return Tag.objects.none()

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        data = {**request.data, 'company': request.user.company_id}
        serializer = self.get_serializer(data=data)
        serializer.is_valid(raise_exception=True)
        tag = serializer.save(company=request.user.company)
        return Response(
            {'success': True, 'data': self.get_serializer(tag).data},
            status=status.HTTP_201_CREATED
        )
