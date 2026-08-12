import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { ExportService } from './export.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';

@Controller('export')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class ExportController {
  constructor(private readonly exportService: ExportService) {}

  @Get('grades/:classId')
  async getGradeRecap(@Param('classId') classId: string) {
    const recap = await this.exportService.getGradeRecap(classId);
    return {
      statusCode: 200,
      message: 'Success',
      data: recap,
    };
  }
}
