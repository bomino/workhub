from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TimesheetViewSet, OOOPeriodViewSet, ApprovalDelegationViewSet

router = DefaultRouter()
router.register('ooo', OOOPeriodViewSet, basename='ooo')
router.register('delegations', ApprovalDelegationViewSet, basename='delegation')
router.register('', TimesheetViewSet, basename='timesheet')

urlpatterns = [
    path('', include(router.urls)),
]
