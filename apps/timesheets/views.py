from datetime import timedelta

from django.db.models import Q
from django.utils import timezone
from django_filters import rest_framework as filters
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from core.permissions import IsAdmin, IsManagerOrAdmin
from apps.timeentries.models import TimeEntry
from .models import Timesheet, TimesheetComment, OOOPeriod, ApprovalDelegation, AdminOverride
from .serializers import (
    TimesheetSerializer,
    TimesheetListSerializer,
    TimesheetSubmitSerializer,
    TimesheetApproveSerializer,
    TimesheetRejectSerializer,
    TimesheetCommentSerializer,
    OOOPeriodSerializer,
    OOOPeriodCreateSerializer,
    ApprovalDelegationSerializer,
    ApprovalDelegationCreateSerializer,
    AdminOverrideSerializer,
)


class TimesheetFilter(filters.FilterSet):
    user = filters.NumberFilter(field_name='user_id')
    status = filters.ChoiceFilter(choices=Timesheet.Status.choices)
    week_start_from = filters.DateFilter(field_name='week_start', lookup_expr='gte')
    week_start_to = filters.DateFilter(field_name='week_start', lookup_expr='lte')

    class Meta:
        model = Timesheet
        fields = ['user', 'status']


class TimesheetViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    filterset_class = TimesheetFilter

    def get_queryset(self):
        user = self.request.user
        queryset = Timesheet.objects.select_related('user', 'approved_by')

        if user.role == 'admin':
            return queryset.filter(user__company=user.company)

        if user.role == 'manager':
            subordinates = user.get_all_subordinates()
            subordinate_ids = [s.id for s in subordinates]
            return queryset.filter(Q(user=user) | Q(user_id__in=subordinate_ids))

        return queryset.filter(user=user)

    def get_serializer_class(self):
        if self.action == 'list':
            return TimesheetListSerializer
        return TimesheetSerializer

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

    @action(detail=False, methods=['get'])
    def current(self, request):
        """Get or create timesheet for current week."""
        today = timezone.now().date()
        week_start_day = request.user.company.week_start_day if request.user.company else 1
        days_since_week_start = (today.weekday() - week_start_day + 7) % 7
        week_start = today - timedelta(days=days_since_week_start)

        timesheet, created = Timesheet.objects.get_or_create(
            user=request.user,
            week_start=week_start,
        )

        if created:
            week_end = week_start + timedelta(days=6)
            TimeEntry.objects.filter(
                user=request.user,
                date__gte=week_start,
                date__lte=week_end,
                timesheet__isnull=True
            ).update(timesheet=timesheet)

        serializer = TimesheetSerializer(timesheet)
        return Response({'success': True, 'data': serializer.data})

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        timesheet = self.get_object()

        if timesheet.user_id != request.user.id:
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Can only submit your own timesheet'}},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status != Timesheet.Status.DRAFT:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Only draft timesheets can be submitted'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = TimesheetSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        timesheet.status = Timesheet.Status.SUBMITTED
        timesheet.submitted_at = timezone.now()
        timesheet.save()

        timesheet.entries.update(is_locked=True)

        if serializer.validated_data.get('comment'):
            TimesheetComment.objects.create(
                timesheet=timesheet,
                author=request.user,
                content=serializer.validated_data['comment']
            )

        return Response({'success': True, 'data': TimesheetSerializer(timesheet).data})

    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        timesheet = self.get_object()

        if not self._can_approve(request.user, timesheet):
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Not authorized to approve this timesheet'}},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status != Timesheet.Status.SUBMITTED:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Only submitted timesheets can be approved'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = TimesheetApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        timesheet.status = Timesheet.Status.APPROVED
        timesheet.approved_at = timezone.now()
        timesheet.approved_by = request.user
        timesheet.save()

        if serializer.validated_data.get('comment'):
            TimesheetComment.objects.create(
                timesheet=timesheet,
                author=request.user,
                content=serializer.validated_data['comment']
            )

        return Response({'success': True, 'data': TimesheetSerializer(timesheet).data})

    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        timesheet = self.get_object()

        if not self._can_approve(request.user, timesheet):
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Not authorized to reject this timesheet'}},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status != Timesheet.Status.SUBMITTED:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Only submitted timesheets can be rejected'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = TimesheetRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        timesheet.status = Timesheet.Status.REJECTED
        timesheet.rejection_reason = serializer.validated_data['reason']
        timesheet.save()

        timesheet.entries.update(is_locked=False)

        if serializer.validated_data.get('comment'):
            TimesheetComment.objects.create(
                timesheet=timesheet,
                author=request.user,
                content=serializer.validated_data['comment']
            )

        return Response({'success': True, 'data': TimesheetSerializer(timesheet).data})

    @action(detail=True, methods=['post'])
    def reopen(self, request, pk=None):
        timesheet = self.get_object()

        if timesheet.user_id != request.user.id:
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Can only reopen your own timesheet'}},
                status=status.HTTP_403_FORBIDDEN
            )

        if timesheet.status not in [Timesheet.Status.SUBMITTED, Timesheet.Status.REJECTED]:
            return Response(
                {'success': False, 'error': {'code': 'BIZ_001', 'message': 'Can only reopen submitted or rejected timesheets'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        timesheet.status = Timesheet.Status.DRAFT
        timesheet.submitted_at = None
        timesheet.rejection_reason = ''
        timesheet.save()

        timesheet.entries.update(is_locked=False)

        return Response({'success': True, 'data': TimesheetSerializer(timesheet).data})

    @action(detail=False, methods=['get'], url_path='pending-approval')
    def pending_approval(self, request):
        """Get timesheets pending approval for current user (as manager)."""
        user = request.user

        subordinates = user.get_all_subordinates()
        subordinate_ids = [s.id for s in subordinates]

        pending = Timesheet.objects.filter(
            user_id__in=subordinate_ids,
            status=Timesheet.Status.SUBMITTED
        ).select_related('user')

        serializer = TimesheetListSerializer(pending, many=True)
        return Response({'success': True, 'data': {'results': serializer.data, 'count': len(serializer.data)}})

    @action(detail=True, methods=['post'], url_path='comments')
    def add_comment(self, request, pk=None):
        timesheet = self.get_object()
        content = request.data.get('content')

        if not content:
            return Response(
                {'success': False, 'error': {'code': 'VAL_003', 'message': 'content is required'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        comment = TimesheetComment.objects.create(
            timesheet=timesheet,
            author=request.user,
            content=content
        )

        return Response(
            {'success': True, 'data': TimesheetCommentSerializer(comment).data},
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsAdmin])
    def admin_override(self, request, pk=None):
        """Admin force approve/reject/reopen timesheet."""
        timesheet = self.get_object()
        action_type = request.data.get('action')
        reason = request.data.get('reason')

        if not action_type or not reason:
            return Response(
                {'success': False, 'error': {'code': 'VAL_003', 'message': 'action and reason are required'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        if action_type not in dict(AdminOverride.Action.choices):
            return Response(
                {'success': False, 'error': {'code': 'VAL_002', 'message': 'Invalid action'}},
                status=status.HTTP_400_BAD_REQUEST
            )

        previous_status = timesheet.status

        AdminOverride.objects.create(
            timesheet=timesheet,
            admin=request.user,
            action=action_type,
            reason=reason,
            previous_status=previous_status
        )

        if action_type == AdminOverride.Action.FORCE_APPROVE:
            timesheet.status = Timesheet.Status.APPROVED
            timesheet.approved_at = timezone.now()
            timesheet.approved_by = request.user
            timesheet.entries.update(is_locked=True)
        elif action_type == AdminOverride.Action.FORCE_REJECT:
            timesheet.status = Timesheet.Status.REJECTED
            timesheet.rejection_reason = reason
            timesheet.entries.update(is_locked=False)
        elif action_type == AdminOverride.Action.REOPEN:
            timesheet.status = Timesheet.Status.DRAFT
            timesheet.submitted_at = None
            timesheet.approved_at = None
            timesheet.approved_by = None
            timesheet.rejection_reason = ''
            timesheet.entries.update(is_locked=False)

        timesheet.save()

        return Response({'success': True, 'data': TimesheetSerializer(timesheet).data})

    def _can_approve(self, user, timesheet):
        if user.role == 'admin':
            return True

        if user.is_manager_of(timesheet.user):
            return True

        today = timezone.now().date()
        delegation = ApprovalDelegation.objects.filter(
            delegator=timesheet.user.manager,
            delegate=user,
            start_date__lte=today,
            end_date__gte=today,
            is_active=True
        ).exists()

        return delegation


class OOOPeriodViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role in ['admin', 'manager']:
            return OOOPeriod.objects.filter(user__company=user.company)
        return OOOPeriod.objects.filter(user=user)

    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return OOOPeriodCreateSerializer
        return OOOPeriodSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ooo = serializer.save()
        return Response(
            {'success': True, 'data': OOOPeriodSerializer(ooo).data},
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, IsManagerOrAdmin])
    def approve(self, request, pk=None):
        ooo = self.get_object()
        ooo.is_approved = True
        ooo.approved_by = request.user
        ooo.save()
        return Response({'success': True, 'data': OOOPeriodSerializer(ooo).data})


class ApprovalDelegationViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return ApprovalDelegation.objects.filter(
            Q(delegator=user) | Q(delegate=user)
        ).select_related('delegator', 'delegate')

    def get_serializer_class(self):
        if self.action == 'create':
            return ApprovalDelegationCreateSerializer
        return ApprovalDelegationSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delegation = serializer.save()
        return Response(
            {'success': True, 'data': ApprovalDelegationSerializer(delegation).data},
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        delegation = self.get_object()
        if delegation.delegator_id != request.user.id:
            return Response(
                {'success': False, 'error': {'code': 'AUTH_004', 'message': 'Can only deactivate your own delegations'}},
                status=status.HTTP_403_FORBIDDEN
            )
        delegation.is_active = False
        delegation.save()
        return Response({'success': True, 'data': ApprovalDelegationSerializer(delegation).data})
