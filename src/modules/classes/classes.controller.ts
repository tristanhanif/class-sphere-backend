import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';

@Controller('classes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClassesController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  @Roles(Role.SUPERADMIN, Role.ADMIN)
  async create(@Body() createClassDto: CreateClassDto) {
    const cls = await this.classesService.create(createClassDto);
    return {
      statusCode: 201,
      message: 'Kelas berhasil ditambahkan',
      data: cls,
    };
  }

  @Get()
  @Roles(Role.SUPERADMIN, Role.ADMIN, Role.USER)
  async findAll() {
    const classes = await this.classesService.findAll();
    return {
      statusCode: 200,
      message: 'Success',
      data: classes,
    };
  }

  @Get(':id')
  @Roles(Role.SUPERADMIN, Role.ADMIN, Role.USER)
  async findOne(@Param('id') id: string) {
    const cls = await this.classesService.findOne(id);
    return {
      statusCode: 200,
      message: 'Success',
      data: cls,
    };
  }

  @Put(':id')
  @Roles(Role.SUPERADMIN, Role.ADMIN)
  async update(@Param('id') id: string, @Body() updateClassDto: UpdateClassDto) {
    const cls = await this.classesService.update(id, updateClassDto);
    return {
      statusCode: 200,
      message: 'Kelas berhasil diperbarui',
      data: cls,
    };
  }

  @Delete(':id')
  @Roles(Role.SUPERADMIN)
  async remove(@Param('id') id: string) {
    const result = await this.classesService.remove(id);
    return {
      statusCode: 200,
      message: result.message,
      data: null,
    };
  }
}
