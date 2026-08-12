import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { CreateClassDto } from './dto/create-class.dto';
import { UpdateClassDto } from './dto/update-class.dto';

@Injectable()
export class ClassesService {
  constructor(private readonly firebaseService: FirebaseService) {}

  private get collection() {
    return this.firebaseService.firestore.collection('classes');
  }

  async create(createClassDto: CreateClassDto) {
    const existing = await this.collection
      .where('name', '==', createClassDto.name)
      .where('academicYear', '==', createClassDto.academicYear)
      .limit(1)
      .get();
      
    if (!existing.empty) {
      throw new BadRequestException('Kelas dengan nama dan tahun ajaran yang sama sudah ada');
    }

    const now = this.firebaseService.Timestamp.now();
    const docRef = await this.collection.add({
      name: createClassDto.name,
      academicYear: createClassDto.academicYear,
      createdAt: now,
    });

    return {
      id: docRef.id,
      name: createClassDto.name,
      academicYear: createClassDto.academicYear,
    };
  }

  async findAll() {
    const snapshot = await this.collection.orderBy('name', 'asc').get();
    return snapshot.docs.map((doc: any) => ({ id: doc.id, ...doc.data() }));
  }

  async findOne(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Kelas tidak ditemukan');
    }
    return { id: doc.id, ...doc.data() };
  }

  async update(id: string, updateClassDto: UpdateClassDto) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Kelas tidak ditemukan');
    }

    await this.collection.doc(id).update(updateClassDto);
    return { id, ...doc.data(), ...updateClassDto };
  }

  async remove(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('Kelas tidak ditemukan');
    }
    await this.collection.doc(id).delete();
    return { message: 'Kelas berhasil dihapus' };
  }
}
