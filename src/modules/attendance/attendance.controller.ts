import {
  Controller,
  Get,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AttendanceService } from './attendance.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';

@Controller('attendance')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Post('check-in')
  @Roles(Role.USER)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: 2 * 1024 * 1024 } }))
  async checkIn(
    @CurrentUser('id') studentId: string,
    @CurrentUser('classId') currentUserClassId: string,
    @Query('classId') classIdFromQuery: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    const classId = classIdFromQuery || currentUserClassId;
    if (!file) {
      // PENTING: lempar exception, JANGAN return objek biasa. Jika return objek,
      // NestJS menganggapnya sukses dan mengirim HTTP 201, sehingga frontend
      // menampilkan "Absensi berhasil!" padahal tidak ada data tersimpan.
      throw new BadRequestException('Foto absensi wajib diunggah');
    }

    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.mimetype)) {
      throw new BadRequestException('Format file harus JPG atau PNG');
    }

    const attendance = await this.attendanceService.checkIn(
      studentId,
      classId,
      file,
      req.body?.status || 'HADIR',
      req.body?.keterangan,
    );
    return {
      statusCode: 201,
      message: 'Absensi berhasil',
      data: attendance,
    };
  }

  @Get('server-time')
  async getServerTime() {
    const time = await this.attendanceService.getServerTime();
    return {
      statusCode: 200,
      message: 'Success',
      data: time,
    };
  }

  @Get()
  @Roles(Role.ADMIN, Role.USER)
  async findAll(
    @Query('classId') classId?: string,
    @Query('date') date?: string,
    @CurrentUser('role') role?: string,
    @CurrentUser('classId') userClassId?: string,
  ) {
    const attendances = await this.attendanceService.findAll(
      role === Role.USER ? userClassId : classId,
      date,
    );
    return {
      statusCode: 200,
      message: 'Success',
      data: attendances,
    };
  }

  @Get('my')
  @Roles(Role.USER)
  async findMyAttendance(@CurrentUser('id') studentId: string) {
    const attendances = await this.attendanceService.findByStudent(studentId);
    return {
      statusCode: 200,
      message: 'Success',
      data: attendances,
    };
  }
}
