from datetime import timedelta
from decimal import Decimal

from django.db.models import Sum, Count, Q, F
from django.db.models.functions import TruncDate, TruncWeek, TruncMonth
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsManagerOrAdmin
from apps.timeentries.models import TimeEntry
from apps.timesheets.models import Timesheet
from apps.projects.models import Project
from apps.users.models import User


class TimeByProjectView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get(self, request):
        company = request.user.company
        if not company:
            return Response({'success': True, 'data': []})

        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        queryset = TimeEntry.objects.filter(
            user__company=company
        )

        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        data = queryset.values(
            'project__id',
            'project__name',
            'project__key'
        ).annotate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
            billable_amount=Sum(F('hours') * F('billing_rate'), filter=Q(is_billable=True)),
            entry_count=Count('id')
        ).order_by('-total_hours')

        result = [
            {
                'project_id': item['project__id'],
                'project_name': item['project__name'],
                'project_key': item['project__key'],
                'total_hours': float(item['total_hours'] or 0),
                'billable_hours': float(item['billable_hours'] or 0),
                'billable_amount': float(item['billable_amount'] or 0),
                'entry_count': item['entry_count'],
            }
            for item in data
        ]

        return Response({'success': True, 'data': result})


class TimeByUserView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get(self, request):
        company = request.user.company
        if not company:
            return Response({'success': True, 'data': []})

        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        queryset = TimeEntry.objects.filter(
            user__company=company
        )

        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        data = queryset.values(
            'user__id',
            'user__first_name',
            'user__last_name',
            'user__email'
        ).annotate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
            billable_amount=Sum(F('hours') * F('billing_rate'), filter=Q(is_billable=True)),
            entry_count=Count('id')
        ).order_by('-total_hours')

        result = [
            {
                'user_id': item['user__id'],
                'user_name': f"{item['user__first_name']} {item['user__last_name']}".strip() or item['user__email'],
                'email': item['user__email'],
                'total_hours': float(item['total_hours'] or 0),
                'billable_hours': float(item['billable_hours'] or 0),
                'billable_amount': float(item['billable_amount'] or 0),
                'entry_count': item['entry_count'],
            }
            for item in data
        ]

        return Response({'success': True, 'data': result})


class BillableSummaryView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get(self, request):
        company = request.user.company
        if not company:
            return Response({'success': True, 'data': {}})

        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')

        queryset = TimeEntry.objects.filter(
            user__company=company
        )

        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        totals = queryset.aggregate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
            non_billable_hours=Sum('hours', filter=Q(is_billable=False)),
            billable_amount=Sum(F('hours') * F('billing_rate'), filter=Q(is_billable=True)),
        )

        total_hours = float(totals['total_hours'] or 0)
        billable_hours = float(totals['billable_hours'] or 0)

        return Response({
            'success': True,
            'data': {
                'total_hours': total_hours,
                'billable_hours': billable_hours,
                'non_billable_hours': float(totals['non_billable_hours'] or 0),
                'billable_amount': float(totals['billable_amount'] or 0),
                'billable_percentage': round((billable_hours / total_hours * 100) if total_hours > 0 else 0, 1),
            }
        })


class TimeTrendView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get(self, request):
        company = request.user.company
        if not company:
            return Response({'success': True, 'data': []})

        start_date = request.query_params.get('start_date')
        end_date = request.query_params.get('end_date')
        group_by = request.query_params.get('group_by', 'day')

        queryset = TimeEntry.objects.filter(
            user__company=company
        )

        if start_date:
            queryset = queryset.filter(date__gte=start_date)
        if end_date:
            queryset = queryset.filter(date__lte=end_date)

        if group_by == 'week':
            trunc_func = TruncWeek('date')
        elif group_by == 'month':
            trunc_func = TruncMonth('date')
        else:
            trunc_func = TruncDate('date')

        data = queryset.annotate(
            period=trunc_func
        ).values('period').annotate(
            total_hours=Sum('hours'),
            billable_hours=Sum('hours', filter=Q(is_billable=True)),
        ).order_by('period')

        result = [
            {
                'period': item['period'].isoformat() if item['period'] else None,
                'total_hours': float(item['total_hours'] or 0),
                'billable_hours': float(item['billable_hours'] or 0),
            }
            for item in data
        ]

        return Response({'success': True, 'data': result})


class ApprovalMetricsView(APIView):
    permission_classes = [IsAuthenticated, IsManagerOrAdmin]

    def get(self, request):
        company = request.user.company
        if not company:
            return Response({'success': True, 'data': {}})

        timesheets = Timesheet.objects.filter(user__company=company)

        status_counts = timesheets.values('status').annotate(count=Count('id'))
        status_dict = {item['status']: item['count'] for item in status_counts}

        total = sum(status_dict.values())
        approved = status_dict.get('approved', 0)

        return Response({
            'success': True,
            'data': {
                'total_timesheets': total,
                'draft': status_dict.get('draft', 0),
                'submitted': status_dict.get('submitted', 0),
                'approved': approved,
                'rejected': status_dict.get('rejected', 0),
                'approval_rate': round((approved / total * 100) if total > 0 else 0, 1),
            }
        })


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        company = user.company
        today = timezone.now().date()
        week_start = today - timedelta(days=today.weekday())

        user_entries = TimeEntry.objects.filter(user=user)

        today_hours = user_entries.filter(date=today).aggregate(total=Sum('hours'))['total'] or Decimal('0')
        week_hours = user_entries.filter(date__gte=week_start, date__lte=today).aggregate(total=Sum('hours'))['total'] or Decimal('0')

        pending_timesheets = 0
        if user.role in ['manager', 'admin']:
            subordinates = user.get_all_subordinates()
            subordinate_ids = [s.id for s in subordinates]
            pending_timesheets = Timesheet.objects.filter(
                user_id__in=subordinate_ids,
                status=Timesheet.Status.SUBMITTED
            ).count()

        active_projects = 0
        if company:
            active_projects = Project.objects.filter(
                company=company,
                status='active'
            ).count()

        return Response({
            'success': True,
            'data': {
                'today_hours': float(today_hours),
                'week_hours': float(week_hours),
                'pending_timesheets': pending_timesheets,
                'active_projects': active_projects,
            }
        })
