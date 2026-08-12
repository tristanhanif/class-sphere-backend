import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ActivitiesService } from './activities.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';

@Controller('activities')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Post()
  @Roles(Role.ADMIN)
  async create(
    @Body() createActivityDto: CreateActivityDto,
    @CurrentUser('id') teacherId: string,
  ) {
    const activity = await this.activitiesService.create(
      createActivityDto,
      teacherId,
    );
    return {
      statusCode: 201,
      message: 'Kegiatan berhasil ditambahkan',
      data: activity,
    };
  }

  @Get()
  @Roles(Role.ADMIN, Role.USER)
  async findAll(
    @Query('classId') classId?: string,
    @CurrentUser('classId') userClassId?: string,
    @CurrentUser('role') role?: string,
  ) {
    const activities = await this.activitiesService.findAll(
      role === Role.USER ? userClassId : classId,
    );
    return {
      statusCode: 200,
      message: 'Success',
      data: activities,
    };
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.USER)
  async findOne(@Param('id') id: string) {
    const activity = await this.activitiesService.findOne(id);
    return {
      statusCode: 200,
      message: 'Success',
      data: activity,
    };
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async remove(@Param('id') id: string) {
    const result = await this.activitiesService.remove(id);
    return {
      statusCode: 200,
      message: result.message,
      data: null,
    };
  }
}
