import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';

@Controller('tasks')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Post()
  @Roles(Role.ADMIN)
  async create(@Body() createTaskDto: CreateTaskDto, @CurrentUser('id') userId: string) {
    const task = await this.tasksService.create(createTaskDto, userId);
    return {
      statusCode: 201,
      message: 'Tugas berhasil ditambahkan',
      data: task,
    };
  }

  @Get()
  @Roles(Role.ADMIN, Role.USER)
  async findAll(
    @Query('classId') classId?: string,
    @CurrentUser('id') userId?: string,
    @CurrentUser('role') role?: string,
  ) {
    const teacherId = role === Role.ADMIN ? userId : undefined;
    const tasks = await this.tasksService.findAll(classId, teacherId);
    return {
      statusCode: 200,
      message: 'Success',
      data: tasks,
    };
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.USER)
  async findOne(@Param('id') id: string) {
    const task = await this.tasksService.findOne(id);
    return {
      statusCode: 200,
      message: 'Success',
      data: task,
    };
  }

  @Put(':id')
  @Roles(Role.ADMIN)
  async update(@Param('id') id: string, @Body() updateTaskDto: UpdateTaskDto) {
    const task = await this.tasksService.update(id, updateTaskDto);
    return {
      statusCode: 200,
      message: 'Tugas berhasil diperbarui',
      data: task,
    };
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  async remove(@Param('id') id: string) {
    const result = await this.tasksService.remove(id);
    return {
      statusCode: 200,
      message: result.message,
      data: null,
    };
  }
}
