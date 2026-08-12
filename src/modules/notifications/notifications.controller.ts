import {
  Controller,
  Get,
  Put,
  Param,
  UseGuards,
} from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findAll(@CurrentUser('id') userId: string) {
    const notifications = await this.notificationsService.findByUser(userId);
    return {
      statusCode: 200,
      message: 'Success',
      data: notifications,
    };
  }

  @Get('unread-count')
  async getUnreadCount(@CurrentUser('id') userId: string) {
    const count = await this.notificationsService.getUnreadCount(userId);
    return {
      statusCode: 200,
      message: 'Success',
      data: { count },
    };
  }

  @Put(':id/read')
  async markAsRead(@Param('id') id: string) {
    await this.notificationsService.markAsRead(id);
    return {
      statusCode: 200,
      message: 'Notifikasi ditandai sudah dibaca',
      data: null,
    };
  }

  @Put('read-all')
  async markAllAsRead(@CurrentUser('id') userId: string) {
    await this.notificationsService.markAllAsRead(userId);
    return {
      statusCode: 200,
      message: 'Semua notifikasi ditandai sudah dibaca',
      data: null,
    };
  }
}
