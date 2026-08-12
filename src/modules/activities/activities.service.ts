import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { CreateActivityDto } from './dto/create-activity.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class ActivitiesService {
  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private get collection() {
    return this.firebaseService.firestore.collection('activities');
  }

  async create(createActivityDto: CreateActivityDto, teacherId: string) {
    const now = this.firebaseService.Timestamp.now();
    const docRef = await this.collection.add({
      title: createActivityDto.title,
      description: createActivityDto.description,
      teacherId,
      targetClassIds: createActivityDto.targetClassIds,
      createdAt: now,
    });

    const activity = {
      id: docRef.id,
      ...createActivityDto,
      teacherId,
    };

    this.eventEmitter.emit('activity.created', activity);

    return activity;
  }

  async findAll(classId?: string) {
    const snapshot = await this.collection.orderBy('createdAt', 'desc').get();
    let activities = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

    if (classId) {
      activities = activities.filter((a: any) =>
        a.targetClassIds?.includes(classId),
      );
    }

    return activities;
  }

  async findOne(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Kegiatan tidak ditemukan');
    }
    return { id: doc.id, ...doc.data() };
  }

  async remove(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Kegiatan tidak ditemukan');
    }
    await this.collection.doc(id).delete();
    return { message: 'Kegiatan berhasil dihapus' };
  }
}
