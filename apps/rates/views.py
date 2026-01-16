from django_filters import rest_framework as filters
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsManagerOrAdmin
from .models import Rate
from .serializers import RateSerializer, RateCreateSerializer, RateUpdateSerializer


class RateFilter(filters.FilterSet):
    employee = filters.NumberFilter(field_name='employee_id')
    project = filters.NumberFilter(field_name='project_id')
    rate_type = filters.ChoiceFilter(choices=Rate.RateType.choices)
    is_active = filters.BooleanFilter()

    class Meta:
        model = Rate
        fields = ['employee', 'project', 'rate_type', 'is_active']


class RateViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]
    filterset_class = RateFilter

    def get_queryset(self):
        user = self.request.user
        if not user.company:
            return Rate.objects.none()
        return Rate.objects.filter(company=user.company).select_related('employee', 'project')

    def get_serializer_class(self):
        if self.action == 'create':
            return RateCreateSerializer
        if self.action in ['update', 'partial_update']:
            return RateUpdateSerializer
        return RateSerializer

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
        rate = serializer.save()
        return Response(
            {'success': True, 'data': RateSerializer(rate).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': RateSerializer(instance).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'])
    def lookup(self, request):
        """Look up the applicable rate for a given employee/project/date combination."""
        from datetime import datetime

        employee_id = request.query_params.get('employee')
        project_id = request.query_params.get('project')
        date_str = request.query_params.get('date')

        if not all([employee_id, project_id]):
            return Response(
                {'success': False, 'error': {'code': 'VAL_003', 'message': 'employee and project are required'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        entry_date = datetime.strptime(date_str, '%Y-%m-%d').date() if date_str else datetime.now().date()

        from apps.users.models import User
        from apps.projects.models import Project

        try:
            employee = User.objects.get(id=employee_id)
            project = Project.objects.get(id=project_id)
        except (User.DoesNotExist, Project.DoesNotExist):
            return Response(
                {'success': False, 'error': {'code': 'NOT_001', 'message': 'Employee or project not found'}},
                status=status.HTTP_404_NOT_FOUND
            )

        hourly_rate, rate_source = Rate.get_rate_for_entry(
            request.user.company, employee, project, entry_date
        )

        return Response({
            'success': True,
            'data': {
                'hourly_rate': str(hourly_rate),
                'rate_source': rate_source,
            }
        })
