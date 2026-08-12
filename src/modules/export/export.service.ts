import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';

@Injectable()
export class ExportService {
  constructor(private readonly firebaseService: FirebaseService) {}

  async getGradeRecap(classId: string) {
    const db = this.firebaseService.firestore;

    const tasksSnap = await db
      .collection('tasks')
      .where('classIds', 'array-contains', classId)
      .get();

    if (tasksSnap.empty) {
      throw new NotFoundException('Tidak ada tugas untuk kelas ini');
    }

    const tasks = tasksSnap.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

    const studentsSnap = await db
      .collection('users')
      .where('classId', '==', classId)
      .where('role', '==', 'USER')
      .get();

    const students = studentsSnap.docs.map((doc: any) => ({
      id: doc.id,
      name: doc.data().name,
      identifier: doc.data().identifier,
    }));

    const submissionsSnap = await db.collection('submissions').get();
    const allSubmissions = submissionsSnap.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
    }));

    const recap = students.map((student: any) => {
      const studentSubmissions = allSubmissions.filter(
        (sub: any) =>
          sub.studentId === student.id && sub.classId === classId,
      );

      const grades: Record<string, any> = {};
      let totalGrade = 0;
      let gradedCount = 0;

      for (const task of tasks) {
        const submission = studentSubmissions.find(
          (sub: any) => sub.taskId === task.id,
        );
        grades[task.id] = {
          title: task.title,
          grade: submission?.grade || null,
          status: submission?.status || 'BELUM_DINILAI',
          isLate: submission?.isLate || false,
        };

        if (submission?.grade != null) {
          totalGrade += submission.grade;
          gradedCount++;
        }
      }

      return {
        studentId: student.id,
        name: student.name,
        identifier: student.identifier,
        grades,
        averageGrade: gradedCount > 0 ? Math.round(totalGrade / gradedCount) : 0,
      };
    });

    return {
      className: classId,
      tasks: tasks.map((t: any) => ({ id: t.id, title: t.title })),
      students: recap,
    };
  }
}
