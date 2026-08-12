import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { Role } from '../../common/enums/role.enum';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

@Injectable()
export class UsersService {
  constructor(private readonly firebaseService: FirebaseService) {}

  private get collection() {
    return this.firebaseService.firestore.collection('users');
  }

  async create(createUserDto: CreateUserDto) {
    const existing = await this.collection
      .where('identifier', '==', createUserDto.identifier)
      .limit(1)
      .get();

    if (!existing.empty) {
      throw new BadRequestException('Identifier sudah digunakan');
    }

    const passwordHash = await bcrypt.hash(createUserDto.password, 10);
    const now = this.firebaseService.Timestamp.now();

    const docRef = await this.collection.add({
      identifier: createUserDto.identifier,
      name: createUserDto.name,
      role: createUserDto.role || Role.USER,
      passwordHash,
      isFirstLogin: true,
      classId: createUserDto.classId || null,
      createdAt: now,
      updatedAt: now,
    });

    return {
      id: docRef.id,
      identifier: createUserDto.identifier,
      name: createUserDto.name,
      role: createUserDto.role || Role.USER,
      classId: createUserDto.classId || null,
    };
  }

  async findAll(role?: Role, classId?: string) {
    let query: any = this.collection;

    if (role) {
      query = query.where('role', '==', role);
    }
    if (classId) {
      query = query.where('classId', '==', classId);
    }

    const snapshot = await query.get();
    return snapshot.docs.map((doc: any) => ({
      id: doc.id,
      ...doc.data(),
      passwordHash: undefined,
    }));
  }

  async findOne(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('User tidak ditemukan');
    }
    return { id: doc.id, ...doc.data(), passwordHash: undefined };
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('User tidak ditemukan');
    }

    const updateData: any = {
      ...updateUserDto,
      updatedAt: this.firebaseService.Timestamp.now(),
    };

    if (updateUserDto.password) {
      updateData.passwordHash = await bcrypt.hash(updateUserDto.password, 10);
      delete updateData.password;
    }

    await this.collection.doc(id).update(updateData);

    return { id, ...updateData, passwordHash: undefined, password: undefined };
  }

  async remove(id: string) {
    const doc = await this.collection.doc(id).get();
    if (!doc.exists) {
      throw new NotFoundException('User tidak ditemukan');
    }
    await this.collection.doc(id).delete();
    return { message: 'User berhasil dihapus' };
  }
}
