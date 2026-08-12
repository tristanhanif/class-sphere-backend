import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { NotificationType } from '../../common/enums/notification-type.enum';

@Injectable()
export class NotificationsService {
  constructor(private readonly firebaseService: FirebaseService) {}

  private get collection() {
    return this.firebaseService.firestore.collection('notifications');
  }

  async create(
    userId: string,
    title: string,
    message: string,
    type: NotificationType,
  ) {
    const now = this.firebaseService.Timestamp.now();
    const docRef = await this.collection.add({
      userId,
      title,
      message,
      type,
      isRead: false,
      createdAt: now,
    });

    return { id: docRef.id, userId, title, message, type, isRead: false };
  }

  async batchCreate(
    userIds: string[],
    title: string,
    message: string,
    type: NotificationType,
  ) {
    const batch = this.firebaseService.firestore.batch();
    const now = this.firebaseService.Timestamp.now();
    const results: any[] = [];

    for (const userId of userIds) {
      const docRef = this.collection.doc();
      batch.set(docRef, {
        userId,
        title,
        message,
        type,
        isRead: false,
        createdAt: now,
      });
      results.push({ id: docRef.id, userId });
    }

    await batch.commit();
    return results;
  }

  async findByUser(userId: string) {
    const snapshot = await this.collection
      .where('userId', '==', userId)
      .get();

    const notifications = snapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return notifications
      .sort((a: any, b: any) => {
        const aTime =
          a.createdAt?.toMillis?.() ?? new Date(a.createdAt ?? 0).getTime();
        const bTime =
          b.createdAt?.toMillis?.() ?? new Date(b.createdAt ?? 0).getTime();
        return bTime - aTime;
      })
      .slice(0, 50);
  }

  async markAsRead(id: string) {
    await this.collection.doc(id).update({ isRead: true });
    return { id, isRead: true };
  }

  async markAllAsRead(userId: string) {
    const snapshot = await this.collection
      .where('userId', '==', userId)
      .where('isRead', '==', false)
      .get();

    const batch = this.firebaseService.firestore.batch();
    snapshot.docs.forEach((doc: any) => {
      batch.update(doc.ref, { isRead: true });
    });
    await batch.commit();

    return { message: 'Semua notifikasi ditandai sudah dibaca' };
  }

  async getUnreadCount(userId: string) {
    const snapshot = await this.collection
      .where('userId', '==', userId)
      .where('isRead', '==', false)
      .get();

    return snapshot.size;
  }
}
