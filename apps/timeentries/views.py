from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count, Q, F
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import TimeEntry
from .serializers import (
    TimeEntrySerializer,
    TimeEntryCreateSerializer,
    TimeEntryUpdateSerializer,
)


class TimeEntryFilter(filters.FilterSet):
    project = filters.NumberFilter(field_name='project_id')
    task = filters.NumberFilter(field_name='task_id')
    user = filters.NumberFilter(field_name='user_id')
    date_from = filters.DateFilter(field_name='date', lookup_expr='gte')
    date_to = filters.DateFilter(field_name='date', lookup_expr='lte')
    is_billable = filters.BooleanFilter()

    class Meta:
        model = TimeEntry
        fields = ['project', 'task', 'user', 'is_billable']


class TimeEntryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filterset_class = TimeEntryFilter

    def get_queryset(self):
        user = self.request.user
        queryset = TimeEntry.objects.select_related('user', 'project', 'task')

        if not user.company:
            return queryset.none()

        if user.role == 'admin':
            return queryset.filter(project__company=user.company)

        if user.role == 'manager':
            subordinates = user.get_all_subordinates()
            subordinate_ids = [s.id for s in subordinates]
            return queryset.filter(
                Q(user=user) | Q(user_id__in=subordinate_ids),
                project__company=user.company
            )

        return queryset.filter(user=user)

    def get_serializer_class(self):
        if self.action == 'create':
            return TimeEntryCreateSerializer
        if self.action in ['update', 'partial_update']:
            return TimeEntryUpdateSerializer
        return TimeEntrySerializer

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
        entry = serializer.save()
        return Response(
            {'success': True, 'data': TimeEntrySerializer(entry).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': TimeEntrySerializer(instance).data})

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        if instance.is_locked:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Cannot delete a locked time entry'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        if instance.timesheet and instance.timesheet.status != 'draft':
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Cannot delete time entry in a submitted timesheet'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        instance.delete()
        return Response({'success': True, 'data': None}, status=status.HTTP_204_NO_CONTENT)

    @action(detail=False, methods=['get'])
    def daily_summary(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            from datetime import datetime
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        else:
            target_date = timezone.now().date()

        entries = self.get_queryset().filter(date=target_date)

        summary = entries.aggregate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
            non_billable_hours=Sum('hours', filter=Q(is_billable=False)),
            entry_count=Count('id'),
        )

        return Response({
            'success': True,
            'data': {
                'date': target_date.isoformat(),
                'total_hours': str(summary['total_hours'] or Decimal('0.00')),
                'billable_hours': str(summary['billable_hours'] or Decimal('0.00')),
                'non_billable_hours': str(summary['non_billable_hours'] or Decimal('0.00')),
                'entry_count': summary['entry_count'] or 0,
            }
        })

    @action(detail=False, methods=['get'])
    def weekly_summary(self, request):
        date_str = request.query_params.get('date')
        if date_str:
            from datetime import datetime
            target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        else:
            target_date = timezone.now().date()

        week_start_day = request.user.company.week_start_day if request.user.company else 1
        days_since_week_start = (target_date.weekday() - week_start_day + 7) % 7
        week_start = target_date - timedelta(days=days_since_week_start)
        week_end = week_start + timedelta(days=6)

        entries = self.get_queryset().filter(date__gte=week_start, date__lte=week_end)

        totals = entries.aggregate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
            billable_amount=Sum(F('hours') * F('billing_rate'), filter=Q(is_billable=True)),
        )

        by_project = entries.values('project__id', 'project__key', 'project__name').annotate(
            hours=Sum('hours'),
            billable_amount=Sum(F('hours') * F('billing_rate'), filter=Q(is_billable=True)),
        ).order_by('-hours')

        return Response({
            'success': True,
            'data': {
                'week_start': week_start.isoformat(),
                'week_end': week_end.isoformat(),
                'total_hours': str(totals['total_hours'] or Decimal('0.00')),
                'billable_hours': str(totals['billable_hours'] or Decimal('0.00')),
                'billable_amount': str(totals['billable_amount'] or Decimal('0.00')),
                'by_project': [
                    {
                        'project_id': p['project__id'],
                        'project_key': p['project__key'],
                        'project_name': p['project__name'],
                        'hours': str(p['hours'] or Decimal('0.00')),
                        'billable_amount': str(p['billable_amount'] or Decimal('0.00')),
                    }
                    for p in by_project
                ],
            }
        })
