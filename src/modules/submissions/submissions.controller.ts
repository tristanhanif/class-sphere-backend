import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { SubmissionsService } from './submissions.service';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { SubmissionStatus } from '../../common/enums/submission-status.enum';

@Controller('submissions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SubmissionsController {
  constructor(private readonly submissionsService: SubmissionsService) {}

  @Post()
  @Roles(Role.USER)
  @UseInterceptors(FileInterceptor('file'))
  async create(
    @Query('taskId') taskId: string,
    @Query('classId') classId: string,
    @CurrentUser('id') studentId: string,
    @Body('submissionData') submissionData: string,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    const submission = await this.submissionsService.create(
      taskId,
      studentId,
      classId,
      submissionData,
      file,
    );
    return {
      statusCode: 201,
      message: 'Tugas berhasil dikumpulkan',
      data: submission,
    };
  }

  @Get()
  @Roles(Role.ADMIN, Role.USER)
  async findAll(
    @Query('taskId') taskId?: string,
    @Query('classId') classId?: string,
    @Query('status') status?: SubmissionStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('search') search?: string,
    @CurrentUser('role') role?: string,
    @CurrentUser('classId') userClassId?: string,
  ) {
    const result = await this.submissionsService.findAll({
      taskId,
      classId: role === Role.USER ? userClassId : classId,
      status,
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 10,
      search,
    });
    return {
      statusCode: 200,
      message: 'Success',
      data: result,
    };
  }

  @Get(':id/file')
  @Roles(Role.ADMIN)
  async getFile(@Param('id') id: string, @Res() res: Response) {
    const { buffer, fileName, contentType } =
      await this.submissionsService.getSubmissionFile(id);
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName.replace(/[\r\n"]/g, '')}"`,
    );
    res.send(buffer);
  }

  @Put(':id/grade')
  @Roles(Role.ADMIN)
  async grade(
    @Param('id') id: string,
    @Body() gradeSubmissionDto: GradeSubmissionDto,
  ) {
    const submission = await this.submissionsService.grade(
      id,
      gradeSubmissionDto.grade,
      gradeSubmissionDto.status,
      gradeSubmissionDto.feedback,
    );
    return {
      statusCode: 200,
      message: 'Penilaian berhasil disimpan',
      data: submission,
    };
  }

  @Get('my')
  @Roles(Role.USER)
  async findMySubmissions(
    @CurrentUser('id') studentId: string,
    @Query('classId') classId?: string,
  ) {
    const submissions = await this.submissionsService.findByStudent(
      studentId,
      classId,
    );
    return {
      statusCode: 200,
      message: 'Success',
      data: submissions,
    };
  }
}
