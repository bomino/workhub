from rest_framework import permissions


class IsAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'admin'


class IsManagerOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('manager', 'admin')


class IsCompanyMember(permissions.BasePermission):
    def has_permission(self, request, view):
        if not request.user.is_authenticated:
            return False
        company_id = view.kwargs.get('company_id') or request.data.get('company')
        if company_id:
            return request.user.company_id == int(company_id)
        return True

    def has_object_permission(self, request, view, obj):
        if hasattr(obj, 'company_id'):
            return request.user.company_id == obj.company_id
        if hasattr(obj, 'company'):
            return request.user.company_id == obj.company.id
        return True


class IsProjectMember(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        from apps.projects.models import ProjectMember

        project = obj if hasattr(obj, 'members') else getattr(obj, 'project', None)
        if not project:
            return False

        if request.user.role == 'admin':
            return True

        if project.owner_id == request.user.id:
            return True

        return ProjectMember.objects.filter(
            project=project,
            user=request.user
        ).exists()


class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True

        owner_field = getattr(view, 'owner_field', 'owner')
        owner = getattr(obj, owner_field, None)

        if owner:
            return owner.id == request.user.id

        return False
