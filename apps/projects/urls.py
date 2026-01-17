from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_nested import routers

from .views import ProjectViewSet, MilestoneViewSet

router = DefaultRouter()
router.register('', ProjectViewSet, basename='project')

projects_router = routers.NestedDefaultRouter(router, '', lookup='project')
projects_router.register('milestones', MilestoneViewSet, basename='project-milestones')

urlpatterns = [
    path('', include(router.urls)),
    path('', include(projects_router.urls)),
]
