import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from './notifications.service';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { NotificationType } from '../../common/enums/notification-type.enum';

@Injectable()
export class NotificationsListener {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly firebaseService: FirebaseService,
  ) {}

  @OnEvent('task.created')
  async handleTaskCreated(payload: any) {
    const db = this.firebaseService.firestore;
    const allStudentIds: string[] = [];

    for (const classId of payload.classIds) {
      const studentsSnap = await db
        .collection('users')
        .where('classId', '==', classId)
        .where('role', '==', 'USER')
        .get();

      studentsSnap.docs.forEach((doc: any) => allStudentIds.push(doc.id));
    }

    if (allStudentIds.length > 0) {
      await this.notificationsService.batchCreate(
        allStudentIds,
        'Tugas Baru',
        `Guru telah menambahkan tugas: ${payload.title}`,
        NotificationType.TASK_CREATED,
      );
    }
  }

  @OnEvent('activity.created')
  async handleActivityCreated(payload: any) {
    const db = this.firebaseService.firestore;
    const allStudentIds: string[] = [];

    for (const classId of payload.targetClassIds) {
      const studentsSnap = await db
        .collection('users')
        .where('classId', '==', classId)
        .where('role', '==', 'USER')
        .get();

      studentsSnap.docs.forEach((doc: any) => allStudentIds.push(doc.id));
    }

    if (allStudentIds.length > 0) {
      const descriptionText = payload.description
        ? ` - ${payload.description.length > 120 ? payload.description.substring(0, 120) + '...' : payload.description}`
        : '';
      await this.notificationsService.batchCreate(
        allStudentIds,
        'Pengumuman Baru',
        `Guru telah membuat pengumuman: ${payload.title}${descriptionText}`,
        NotificationType.ACTIVITY_CREATED,
      );
    }
  }

  @OnEvent('submission.graded')
  async handleSubmissionGraded(payload: any) {
    const feedbackMap: Record<string, string> = {
      SUDAH_DINILAI: `Tugas anda telah dinilai: ${payload.grade}`,
      PERLU_REVISI: `Tugas anda perlu revisi. Nilai: ${payload.grade}`,
    };

    const message = feedbackMap[payload.status] || `Tugas telah dinilai: ${payload.grade}`;

    await this.notificationsService.create(
      payload.studentId,
      'Penilaian Tugas',
      message,
      NotificationType.GRADE_UPDATED,
    );
  }
}
