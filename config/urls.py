from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(['GET'])
@permission_classes([AllowAny])
def api_root(request):
    return Response({
        'success': True,
        'data': {
            'name': 'WorkHub API',
            'version': 'v1',
            'endpoints': {
                'auth': '/api/v1/auth/',
                'users': '/api/v1/users/',
                'companies': '/api/v1/companies/',
                'projects': '/api/v1/projects/',
                'tasks': '/api/v1/tasks/',
                'time_entries': '/api/v1/time-entries/',
                'timesheets': '/api/v1/timesheets/',
                'rates': '/api/v1/rates/',
                'notifications': '/api/v1/notifications/',
                'docs': '/api/docs/',
            }
        }
    })


urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include([
        path('', api_root, name='api-root'),
        path('auth/', include('apps.users.urls')),
        path('companies/', include('apps.companies.urls')),
        path('users/', include('apps.users.urls_users')),
        path('projects/', include('apps.projects.urls')),
        path('tasks/', include('apps.tasks.urls')),
        path('rates/', include('apps.rates.urls')),
        path('time-entries/', include('apps.timeentries.urls')),
        path('timesheets/', include('apps.timesheets.urls')),
        path('comments/', include('apps.comments.urls')),
        path('files/', include('apps.files.urls')),
        path('notifications/', include('apps.notifications.urls')),
        path('activity/', include('apps.activity.urls')),
        path('reports/', include('apps.reports.urls')),
    ])),
    path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
    path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
