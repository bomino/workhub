from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.permissions import IsAdmin, IsCompanyMember
from .models import Company, CompanySettings, CompanySettingsAudit
from .serializers import (
    CompanySerializer,
    CompanyCreateSerializer,
    CompanyListSerializer,
    CompanySettingsSerializer,
)


class CompanyViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        if user.role == 'admin' and user.company is None:
            return Company.objects.all()
        return Company.objects.filter(id=user.company_id)

    def get_serializer_class(self):
        if self.action == 'create':
            return CompanyCreateSerializer
        if self.action == 'list':
            return CompanyListSerializer
        return CompanySerializer

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        serializer = self.get_serializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data})

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        serializer = self.get_serializer(instance)
        return Response({'success': True, 'data': serializer.data})

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        return Response(
            {'success': True, 'data': CompanySerializer(company).data},
            status=status.HTTP_201_CREATED
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        return Response({'success': True, 'data': serializer.data})

    @action(detail=True, methods=['get', 'put'], url_path='settings', url_name='settings', permission_classes=[IsAuthenticated, IsCompanyMember])
    def company_settings(self, request, pk=None):
        company = self.get_object()
        company_settings, _ = CompanySettings.objects.get_or_create(company=company)

        if request.method == 'GET':
            serializer = CompanySettingsSerializer(company_settings)
            return Response({'success': True, 'data': serializer.data})

        old_values = {f.name: getattr(company_settings, f.name) for f in CompanySettings._meta.fields if f.name != 'id' and f.name != 'company'}

        serializer = CompanySettingsSerializer(company_settings, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        for field_name, old_value in old_values.items():
            new_value = getattr(company_settings, field_name)
            if str(old_value) != str(new_value):
                CompanySettingsAudit.objects.create(
                    company=company,
                    changed_by=request.user,
                    field_name=field_name,
                    old_value=str(old_value),
                    new_value=str(new_value),
                )

        return Response({'success': True, 'data': serializer.data})
