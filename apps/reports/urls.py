from django.urls import path
from .views import (
    TimeByProjectView,
    TimeByUserView,
    BillableSummaryView,
    TimeTrendView,
    ApprovalMetricsView,
    DashboardSummaryView,
)

urlpatterns = [
    path('time-by-project/', TimeByProjectView.as_view(), name='time-by-project'),
    path('time-by-user/', TimeByUserView.as_view(), name='time-by-user'),
    path('billable-summary/', BillableSummaryView.as_view(), name='billable-summary'),
    path('time-trend/', TimeTrendView.as_view(), name='time-trend'),
    path('approval-metrics/', ApprovalMetricsView.as_view(), name='approval-metrics'),
    path('dashboard-summary/', DashboardSummaryView.as_view(), name='dashboard-summary'),
]
