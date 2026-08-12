import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import cloudinary from '../../config/cloudinary.config';
import { formatInTimeZone } from 'date-fns-tz';
import { parse, isAfter, isBefore } from 'date-fns';

@Injectable()
export class AttendanceService {
  constructor(private readonly firebaseService: FirebaseService) {}

  private get collection() {
    return this.firebaseService.firestore.collection('attendances');
  }

  private getServerTimeWIB(): Date {
    const now = new Date();
    const wibString = formatInTimeZone(now, 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
    return parse(wibString, 'yyyy-MM-dd HH:mm:ss', new Date());
  }

  private checkAttendanceWindow(serverTimeWIB: Date): void {
    const hours = serverTimeWIB.getHours();
    const minutes = serverTimeWIB.getMinutes();
    const totalMinutes = hours * 60 + minutes;

    const startWindow = 7 * 60; // 07:00
    const endWindow = 15 * 60; // 15:00

    if (totalMinutes < startWindow || totalMinutes > endWindow) {
      throw new BadRequestException(
        'Di luar jam absensi. Jam absensi hanya dibuka pada 07:00 - 15:00 WIB',
      );
    }
  }

  async checkIn(
    studentId: string,
    classId: string,
    file: Express.Multer.File,
    status: string = 'HADIR',
    keterangan?: string,
  ) {
    const serverTimeWIB = this.getServerTimeWIB();
    this.checkAttendanceWindow(serverTimeWIB);

    const todayStr = formatInTimeZone(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');

    const existing = await this.collection
      .where('studentId', '==', studentId)
      .where('date', '==', todayStr)
      .limit(1)
      .get();

    if (!existing.empty) {
      throw new BadRequestException('Anda sudah melakukan absensi hari ini');
    }

    // Upload foto ke Cloudinary bersifat best-effort: jika gagal (mis. kredensial
    // belum diisi), absensi TETAP tersimpan agar data tidak hilang.
    let photoUrl: string | null = null;
    try {
      photoUrl = await this.uploadPhotoToCloudinary(file.buffer, todayStr, studentId);
    } catch (error) {
      console.error(
        `[Attendance] Gagal mengunggah foto absensi untuk ${studentId}:`,
        (error as Error)?.message || String(error),
      );
    }

    const now = this.firebaseService.Timestamp.now();
    const docRef = await this.collection.add({
      studentId,
      classId,
      date: todayStr,
      photoUrl,
      status,
      keterangan: keterangan || null,
      submittedAt: now,
    });

    return {
      id: docRef.id,
      studentId,
      classId,
      date: todayStr,
      photoUrl,
      status,
      keterangan: keterangan || null,
      submittedAt: now,
    };
  }

  /**
   * Unggah foto bukti absensi ke Cloudinary dan kembalikan secure_url.
   * Foto disimpan di folder `classsphere/attendance/{tanggal}/{studentId}`.
   */
  private uploadPhotoToCloudinary(
    buffer: Buffer,
    todayStr: string,
    studentId: string,
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `classsphere/attendance/${todayStr}`,
          public_id: studentId,
          resource_type: 'image',
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result) return reject(new Error('Upload gagal tanpa hasil'));
          resolve(result.secure_url);
        },
      );

      uploadStream.end(buffer);
    });
  }

  async findAll(classId?: string, date?: string) {
    let query: any = this.collection;

    if (classId) {
      query = query.where('classId', '==', classId);
    }
    if (date) {
      query = query.where('date', '==', date);
    }

    const snapshot = await query.get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
  }

  async findByStudent(studentId: string) {
    const snapshot = await this.collection
      .where('studentId', '==', studentId)
      .get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
  }

  async getServerTime() {
    const now = new Date();
    const wibString = formatInTimeZone(now, 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
    const serverTimeWIB = this.getServerTimeWIB();
    const hours = serverTimeWIB.getHours();
    const minutes = serverTimeWIB.getMinutes();
    const totalMinutes = hours * 60 + minutes;
    const isAttendanceOpen = totalMinutes >= 420 && totalMinutes <= 900; // 07:00 - 15:00

    return {
      serverTime: wibString,
      timezone: 'Asia/Jakarta',
      isAttendanceOpen,
    };
  }
}
