from django.db.models import Q
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.models import User
from core.permissions import IsCompanyMember, IsProjectMember
from .models import Project, ProjectMember, Milestone
from .serializers import (
    ProjectSerializer,
    ProjectListSerializer,
    ProjectCreateSerializer,
    ProjectUpdateSerializer,
    ProjectMemberSerializer,
    MilestoneSerializer,
    AddMemberSerializer,
)


class ProjectViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsCompanyMember]

    def get_queryset(self):
        user = self.request.user
        if not user.company:
            return Project.objects.none()

        queryset = Project.objects.filter(company=user.company)

        if user.role == 'admin':
            return queryset

        return queryset.filter(
            Q(owner=user) |
            Q(members=user) |
            Q(visibility=Project.Visibility.COMPANY)
        ).distinct()

    def get_serializer_class(self):
        if self.action == 'create':
            return ProjectCreateSerializer
        if self.action in ['update', 'partial_update']:
            return ProjectUpdateSerializer
        if self.action == 'list':
            return ProjectListSerializer
        return ProjectSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())

        status_filter = request.query_params.get('status')
        if status_filter:
            queryset = queryset.filter(status=status_filter)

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
        project = serializer.save()
        return Response(
            {'success': True, 'data': ProjectSerializer(project).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': ProjectSerializer(instance).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get', 'post'])
    def members(self, request, pk=None):
        project = self.get_object()

        if request.method == 'GET':
            members = ProjectMember.objects.filter(project=project).select_related('user')
            serializer = ProjectMemberSerializer(members, many=True)
            return Response({'success': True, 'data': serializer.data})

        serializer = AddMemberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user_id = serializer.validated_data['user_id']
        role = serializer.validated_data['role']

        try:
            user = User.objects.get(id=user_id, company=project.company)
        except User.DoesNotExist:
            return Response(
                {'success': False, 'error': {'code': 'NOT_004', 'message': 'User not found'}},
                status=status.HTTP_404_NOT_FOUND
            )

        member, created = ProjectMember.objects.get_or_create(
            project=project,
            user=user,
            defaults={'role': role}
        )

        if not created:
            member.role = role
            member.save(update_fields=['role'])

        return Response(
            {'success': True, 'data': ProjectMemberSerializer(member).data},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK
        )

    @action(detail=True, methods=['delete'], url_path='members/(?P<user_id>[^/.]+)')
    def remove_member(self, request, pk=None, user_id=None):
        project = self.get_object()

        try:
            member = ProjectMember.objects.get(project=project, user_id=user_id)
        except ProjectMember.DoesNotExist:
            return Response(
                {'success': False, 'error': {'code': 'NOT_001', 'message': 'Member not found'}},
                status=status.HTTP_404_NOT_FOUND
            )

        member.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=['get', 'post'])
    def milestones(self, request, pk=None):
        project = self.get_object()

        if request.method == 'GET':
            milestones = Milestone.objects.filter(project=project)
            serializer = MilestoneSerializer(milestones, many=True)
            return Response({'success': True, 'data': serializer.data})

        serializer = MilestoneSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        milestone = serializer.save(project=project)
        return Response(
            {'success': True, 'data': MilestoneSerializer(milestone).data},
            status=status.HTTP_201_CREATED
        )


class MilestoneViewSet(viewsets.ModelViewSet):
    serializer_class = MilestoneSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        project_pk = self.kwargs.get('project_pk')
        return Milestone.objects.filter(project_id=project_pk)

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        project_pk = self.kwargs.get('project_pk')
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        milestone = serializer.save(project_id=project_pk)
        return Response(
            {'success': True, 'data': self.get_serializer(milestone).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': serializer.data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)
