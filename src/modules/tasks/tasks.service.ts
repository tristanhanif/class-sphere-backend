import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class TasksService {
  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  private get collection() {
    return this.firebaseService.firestore.collection('tasks');
  }

  async create(createTaskDto: CreateTaskDto, teacherId: string) {
    const now = this.firebaseService.Timestamp.now();
    const docRef = await this.collection.add({
      title: createTaskDto.title,
      description: createTaskDto.description || '',
      subject: createTaskDto.subject,
      teacherId,
      classIds: createTaskDto.classIds,
      deadline: createTaskDto.deadline,
      submissionType: createTaskDto.submissionType,
      createdAt: now,
      updatedAt: now,
    });

    const task = { id: docRef.id, ...createTaskDto, teacherId };

    this.eventEmitter.emit('task.created', task);

    return task;
  }

  async findAll(classId?: string, teacherId?: string) {
    let query: any = this.collection;

    if (teacherId) {
      query = query.where('teacherId', '==', teacherId);
    }

    const snapshot = await query.orderBy('createdAt', 'desc').get();
    let tasks = snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));

    if (classId) {
      tasks = tasks.filter((task: any) => task.classIds?.includes(classId));
    }

    return tasks;
  }

  async findOne(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }
    return { id: doc.id, ...doc.data() };
  }

  async update(id: string, updateTaskDto: UpdateTaskDto) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }

    const updateData: any = {
      ...updateTaskDto,
      updatedAt: this.firebaseService.Timestamp.now(),
    };

    await this.collection.doc(id).update(updateData);
    return { id, ...doc.data(), ...updateData };
  }

  async remove(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Tugas tidak ditemukan');
    }
    await this.collection.doc(id).delete();
    return { message: 'Tugas berhasil dihapus' };
  }
}
