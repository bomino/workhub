from django.contrib.auth import authenticate
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from apps.companies.serializers import CompanyListSerializer
from .models import User


class ManagerSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name']


class UserListSerializer(serializers.ModelSerializer):
    manager = ManagerSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'avatar_url', 'job_title', 'role', 'status', 'manager', 'created_at']


class UserSerializer(serializers.ModelSerializer):
    company = CompanyListSerializer(read_only=True)
    manager = UserListSerializer(read_only=True)

    class Meta:
        model = User
        fields = [
            'id', 'email', 'first_name', 'last_name', 'avatar_url',
            'job_title', 'phone', 'timezone', 'company', 'manager',
            'role', 'status', 'notification_preferences',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'email', 'role', 'status', 'created_at', 'updated_at']


class UserCreateSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    company_id = serializers.IntegerField(write_only=True, required=False)
    manager_id = serializers.IntegerField(write_only=True, required=False)

    class Meta:
        model = User
        fields = [
            'email', 'password', 'first_name', 'last_name',
            'job_title', 'phone', 'timezone', 'company_id', 'manager_id',
        ]

    def create(self, validated_data):
        company_id = validated_data.pop('company_id', None)
        manager_id = validated_data.pop('manager_id', None)
        password = validated_data.pop('password')

        user = User(**validated_data)
        user.set_password(password)
        if company_id:
            user.company_id = company_id
        if manager_id:
            user.manager_id = manager_id
        user.save()
        return user


class UserUpdateSerializer(serializers.ModelSerializer):
    manager_id = serializers.IntegerField(write_only=True, required=False, allow_null=True)

    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'avatar_url', 'job_title',
            'phone', 'timezone', 'manager_id', 'notification_preferences',
        ]

    def update(self, instance, validated_data):
        manager_id = validated_data.pop('manager_id', None)
        if manager_id is not None:
            instance.manager_id = manager_id if manager_id else None

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        return instance


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100)
    company_name = serializers.CharField(max_length=255, required=False)

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Email already registered')
        return value

    def create(self, validated_data):
        from apps.companies.models import Company, CompanySettings
        from django.utils.text import slugify

        company_name = validated_data.pop('company_name', None)

        company = None
        if company_name:
            slug = slugify(company_name)
            base_slug = slug
            counter = 1
            while Company.objects.filter(slug=slug).exists():
                slug = f"{base_slug}-{counter}"
                counter += 1

            company = Company.objects.create(name=company_name, slug=slug)
            CompanySettings.objects.create(company=company)

        user = User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            company=company,
            role='admin' if company else 'member',
        )

        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        user = authenticate(email=data['email'], password=data['password'])
        if not user:
            raise serializers.ValidationError('Invalid credentials')
        if not user.is_active:
            raise serializers.ValidationError('Account is disabled')
        data['user'] = user
        return data


class TokenSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    user = UserSerializer()


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_old_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect')
        return value
