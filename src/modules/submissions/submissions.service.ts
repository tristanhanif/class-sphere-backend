import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { get as httpsGet } from 'https';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SubmissionStatus } from '../../common/enums/submission-status.enum';
import { formatInTimeZone } from 'date-fns-tz';
import { isAfter } from 'date-fns';
import cloudinary from '../../config/cloudinary.config';

@Injectable()
export class SubmissionsService {
  private readonly logger = new Logger(SubmissionsService.name);

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private get collection() {
    return this.firebaseService.firestore.collection('submissions');
  }

  private get tasksCollection() {
    return this.firebaseService.firestore.collection('tasks');
  }

  async create(
    taskId: string,
    studentId: string,
    classId: string,
    submissionData: string,
    file?: Express.Multer.File,
  ) {
    const taskDoc = await this.tasksCollection.doc(taskId).get();
    if (!taskDoc.exists) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }

    const taskData = taskDoc.data()!;
    let fileUrl = submissionData;
    let fileName: string | null = null;

    if (file) {
      // Sanitasi nama file (spasi, simbol, dsb.) agar aman dijadikan
      // public_id Cloudinary. Ekstensi dipertahankan untuk deteksi tipe.
      const safeName = file.originalname.replace(/[^\w.\-]+/g, '_');
      const baseName = safeName.replace(/\.[^.]+$/, ''); // tanpa ekstensi
      const publicId = `${studentId}_${baseName}`;

      try {
        const result = await this.uploadToCloudinary(
          file.buffer,
          taskId,
          publicId,
        );
        fileUrl = result.secure_url;
        fileName = safeName;

        // Hapus file Cloudinary lama (best-effort) saat murid mengumpulkan
        // ulang dengan nama file berbeda, agar file tidak menumpuk.
        const existing = await this.collection
          .where('taskId', '==', taskId)
          .where('studentId', '==', studentId)
          .limit(1)
          .get();
        if (!existing.empty) {
          const oldUrl = existing.docs[0].data()
            ?.submissionData as string | undefined;
          if (oldUrl && oldUrl.startsWith('https://res.cloudinary.com/')) {
            try {
              const segments = oldUrl.split('/');
              const uploadIdx = segments.indexOf('upload');
              const publicPath = segments
                .slice(uploadIdx + 1)
                .map(decodeURIComponent)
                .join('/')
                .replace(/^v\d+\//, '');
              await cloudinary.uploader.destroy(publicPath, {
                resource_type: 'raw',
              });
            } catch (error: unknown) {
              this.logger.warn(
                `Gagal menghapus file Cloudinary lama: ${
                  error instanceof Error ? error.message : 'Unknown error'
                }`,
              );
            }
          }
        }
      } catch (error: unknown) {
        this.logger.error(
          `Gagal mengunggah file tugas ke Cloudinary: ${
            error instanceof Error ? error.message : 'Unknown error'
          }`,
          error instanceof Error ? error.stack : undefined,
        );
        throw new InternalServerErrorException(
          'Gagal mengunggah file tugas. Pastikan kredensial Cloudinary (CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET) di .env sudah terisi dan akun Cloudinary aktif.',
        );
      }
    }

    const deadline = taskData.deadline?.toDate
      ? taskData.deadline.toDate()
      : new Date(taskData.deadline);

    const isLate = isAfter(new Date(), deadline);

    const existingSubmission = await this.collection
      .where('taskId', '==', taskId)
      .where('studentId', '==', studentId)
      .limit(1)
      .get();

    const now = this.firebaseService.Timestamp.now();
    const submissionPayload: any = {
      taskId,
      studentId,
      classId,
      submissionData: fileUrl,
      fileName,
      status: SubmissionStatus.BELUM_DINILAI,
      grade: null,
      teacherFeedback: null,
      isLate,
      submittedAt: now,
    };

    if (!existingSubmission.empty) {
      await existingSubmission.docs[0].ref.update(submissionPayload);
      return { id: existingSubmission.docs[0].id, ...submissionPayload };
    }

    const docRef = await this.collection.add(submissionPayload);
    return { id: docRef.id, ...submissionPayload };
  }

  async findAll(query: {
    taskId?: string;
    classId?: string;
    status?: SubmissionStatus;
    page?: number;
    limit?: number;
    search?: string;
  }) {
    const {
      taskId,
      classId,
      status,
      page = 1,
      limit = 10,
      search,
    } = query;

    let firestoreQuery: any = this.collection;

    if (taskId) {
      firestoreQuery = firestoreQuery.where('taskId', '==', taskId);
    }
    if (classId) {
      firestoreQuery = firestoreQuery.where('classId', '==', classId);
    }
    if (status) {
      firestoreQuery = firestoreQuery.where('status', '==', status);
    }

    const snapshot = await firestoreQuery.get();
    let submissions = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

    // Muat data users SEKALI (dengan filter nama jika ada pencarian),
    // dipakai untuk memfilter submission dan melampirkan nama murid
    // agar halaman penilaian tidak perlu memanggil endpoint /users
    // (yang khusus SUPERADMIN).
    if (submissions.length > 0) {
      const usersCollection = this.firebaseService.firestore.collection('users');
      const usersSnap = search
        ? await usersCollection
            .where('name', '>=', search)
            .where('name', '<=', search + '\uf8ff')
            .get()
        : await usersCollection.get();

      const nameMap = new Map<string, string>();
      usersSnap.docs.forEach((doc) => {
        const data = doc.data() as { name?: string } | undefined;
        nameMap.set(doc.id, data?.name || '');
      });

      if (search) {
        const userIds = usersSnap.docs.map((d: any) => d.id);
        submissions = submissions.filter((s: any) =>
          userIds.includes(s.studentId),
        );
      }

      submissions = submissions.map((s: any) => ({
        ...s,
        studentName: nameMap.get(s.studentId) || '',
      }));
    }

    const total = submissions.length;
    const offset = (page - 1) * limit;
    const paginated = submissions.slice(offset, offset + limit);

    return {
      submissions: paginated,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async grade(
    id: string,
    grade: number,
    status: SubmissionStatus,
    feedback?: string,
  ) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Submission tidak ditemukan');
    }

    const updateData: any = {
      grade,
      status,
      updatedAt: this.firebaseService.Timestamp.now(),
    };

    if (feedback) {
      updateData.teacherFeedback = feedback;
    }

    await this.collection.doc(id).update(updateData);

    const submission = doc.data()!;
    this.eventEmitter.emit('submission.graded', {
      studentId: submission.studentId,
      taskId: submission.taskId,
      grade,
      status,
    });

    return { id, ...submission, ...updateData };
  }

  /**
   * Mengunduh file pengumpulan (mis. PDF) dan mengembalikannya sebagai
   * buffer beserta metadata-nya untuk endpoint GET /submissions/:id/file.
   * - Submission baru disimpan di Cloudinary (folder classsphere/submissions).
   * - Submission lama yang masih memakai Firebase Storage tetap didukung.
   */
  async getSubmissionFile(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Submission tidak ditemukan');
    }

    const submission = doc.data() as {
      studentId?: string;
      submissionData?: string;
      fileName?: string | null;
    };
    const fileUrl: string = submission?.submissionData || '';

    if (!fileUrl) {
      throw new BadRequestException('Pengumpulan ini tidak memiliki file');
    }

    // Path lama (Firebase Storage) - pertahankan kompatibilitas.
    if (fileUrl.startsWith('https://storage.googleapis.com/')) {
      return this.getSubmissionFileFromFirebase(
        fileUrl,
        submission.studentId || '',
      );
    }

    // Path baru (Cloudinary).
    if (fileUrl.startsWith('https://res.cloudinary.com/')) {
      return this.getSubmissionFileFromCloudinary(
        fileUrl,
        submission.fileName,
        submission.studentId || '',
      );
    }

    throw new BadRequestException('Pengumpulan ini tidak memiliki file');
  }

  /** Unduh file Cloudinary dan kembalikan buffer + nama + tipe yang benar. */
  private async getSubmissionFileFromCloudinary(
    fileUrl: string,
    storedFileName?: string | null,
    studentId?: string,
  ) {
    let buffer: Buffer;
    try {
      buffer = await this.fetchBuffer(fileUrl);
    } catch (error: unknown) {
      this.logger.error(
        `Gagal mengunduh file dari Cloudinary: ${
          error instanceof Error ? error.message : 'Unknown error'
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new InternalServerErrorException(
        'Gagal mengunduh file pengumpulan dari Cloudinary.',
      );
    }

    const fileName =
      storedFileName || this.deriveFileNameFromUrl(fileUrl, studentId);

    return {
      buffer,
      fileName,
      contentType: this.contentTypeFromFileName(fileName),
    };
  }

  /** Unduh file dari Firebase Storage (untuk submission lama). */
  private async getSubmissionFileFromFirebase(
    fileUrl: string,
    studentId: string,
  ) {
    const parsed = new URL(fileUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const [bucketName, ...pathSegments] = segments;
    const filePath = pathSegments.map(decodeURIComponent).join('/');

    const bucketFile = this.firebaseService.storage
      .bucket(bucketName)
      .file(filePath);

    const [metadata] = await bucketFile.getMetadata();
    const [buffer] = await bucketFile.download();

    const rawName = decodeURIComponent(
      segments[segments.length - 1] || 'tugas',
    );
    const fileName =
      studentId && rawName.startsWith(`${studentId}_`)
        ? rawName.slice(studentId.length + 1)
        : rawName;

    return {
      buffer,
      fileName,
      contentType: metadata.contentType || 'application/octet-stream',
    };
  }

  /** Ambil seluruh body URL sebagai Buffer (Node https native). */
  private fetchBuffer(url: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const req = httpsGet(url, (res) => {
        if (res.statusCode && res.statusCode >= 400) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => resolve(Buffer.concat(chunks)));
        res.on('error', reject);
      });
      req.setTimeout(30_000, () => {
        req.destroy(new Error('Timeout mengunduh file'));
      });
      req.on('error', reject);
    });
  }

  /** Turunkan nama file dari segmen terakhir URL (fallback saja). */
  private deriveFileNameFromUrl(fileUrl: string, studentId?: string): string {
    const rawName = decodeURIComponent(fileUrl.split('/').pop() || 'tugas');
    const name =
      studentId && rawName.startsWith(`${studentId}_`)
        ? rawName.slice(studentId.length + 1)
        : rawName;
    return name || 'tugas';
  }

  /** Petakan ekstensi file ke Content-Type. */
  private contentTypeFromFileName(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    const map: Record<string, string> = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      zip: 'application/zip',
      rar: 'application/vnd.rar',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
    };
    return map[ext] || 'application/octet-stream';
  }

  /**
   * Unggah file tugas ke Cloudinary (folder classsphere/submissions/{taskId})
   * dan kembalikan hasil upload. Pola sama dengan upload foto absensi.
   */
  private uploadToCloudinary(
    buffer: Buffer,
    taskId: string,
    publicId: string,
  ): Promise<{ secure_url: string }> {
    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: `classsphere/submissions/${taskId}`,
          public_id: publicId,
          resource_type: 'raw',
          // Saat murid mengumpulkan ulang dengan nama file sama, timpa asset
          // lama alih-alih membuat duplikat (menghemat kuota storage gratis).
          overwrite: true,
        },
        (error, result) => {
          if (error) return reject(error);
          if (!result) return reject(new Error('Upload gagal tanpa hasil'));
          resolve(result);
        },
      );

      uploadStream.end(buffer);
    });
  }

  async findByStudent(studentId: string, classId?: string) {
    let query: any = this.collection.where('studentId', '==', studentId);

    if (classId) {
      query = query.where('classId', '==', classId);
    }

    const snapshot = await query.get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
  }
}
