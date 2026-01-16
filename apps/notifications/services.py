from .models import Notification


class NotificationService:
    @staticmethod
    def create_task_assigned_notification(task, assignee, actor):
        return Notification.objects.create(
            recipient=assignee,
            notification_type=Notification.NotificationType.TASK_ASSIGNED,
            title=f"New task assigned: {task.task_key}",
            message=f"{actor.full_name} assigned you to '{task.title}'",
            actor=actor,
            task=task,
            project=task.project,
        )

    @staticmethod
    def create_task_comment_notification(task, comment, author):
        watchers = task.watchers.exclude(id=author.id)
        notifications = []
        for watcher in watchers:
            notifications.append(Notification(
                recipient=watcher,
                notification_type=Notification.NotificationType.TASK_COMMENTED,
                title=f"New comment on {task.task_key}",
                message=f"{author.full_name} commented on '{task.title}'",
                actor=author,
                task=task,
                project=task.project,
            ))
        return Notification.objects.bulk_create(notifications)

    @staticmethod
    def create_timesheet_submitted_notification(timesheet):
        if not timesheet.user.manager:
            return None
        return Notification.objects.create(
            recipient=timesheet.user.manager,
            notification_type=Notification.NotificationType.TIMESHEET_SUBMITTED,
            title=f"Timesheet submitted for review",
            message=f"{timesheet.user.full_name} submitted timesheet for week of {timesheet.week_start}",
            actor=timesheet.user,
            timesheet=timesheet,
        )

    @staticmethod
    def create_timesheet_approved_notification(timesheet, approver):
        return Notification.objects.create(
            recipient=timesheet.user,
            notification_type=Notification.NotificationType.TIMESHEET_APPROVED,
            title=f"Timesheet approved",
            message=f"{approver.full_name} approved your timesheet for week of {timesheet.week_start}",
            actor=approver,
            timesheet=timesheet,
        )

    @staticmethod
    def create_timesheet_rejected_notification(timesheet, rejector, reason):
        return Notification.objects.create(
            recipient=timesheet.user,
            notification_type=Notification.NotificationType.TIMESHEET_REJECTED,
            title=f"Timesheet rejected",
            message=f"{rejector.full_name} rejected your timesheet: {reason}",
            actor=rejector,
            timesheet=timesheet,
        )

    @staticmethod
    def create_project_added_notification(project, member, actor):
        return Notification.objects.create(
            recipient=member,
            notification_type=Notification.NotificationType.PROJECT_ADDED,
            title=f"Added to project: {project.key}",
            message=f"{actor.full_name} added you to project '{project.name}'",
            actor=actor,
            project=project,
        )
