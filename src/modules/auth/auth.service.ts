import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { FirebaseService } from '../../providers/firebase/firebase.service';
import { Role } from '../../common/enums/role.enum';

@Injectable()
export class AuthService {
  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly jwtService: JwtService,
  ) {}

  async login(identifier: string, password: string) {
    const db = this.firebaseService.firestore;

    const usersRef = db.collection('users');
    const snapshot = await usersRef
      .where('identifier', '==', identifier)
      .limit(1)
      .get();

    if (snapshot.empty) {
      throw new UnauthorizedException('Identifier atau password salah');
    }

    const userDoc = snapshot.docs[0];
    const userData = userDoc.data();

    const isPasswordValid = await bcrypt.compare(password, userData.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Identifier atau password salah');
    }

    const payload = {
      sub: userDoc.id,
      role: userData.role,
      isFirstLogin: userData.isFirstLogin,
    };

    const token = this.jwtService.sign(payload);

    return {
      token,
      user: {
        id: userDoc.id,
        identifier: userData.identifier,
        name: userData.name,
        role: userData.role,
        isFirstLogin: userData.isFirstLogin,
        classId: userData.classId || null,
      },
    };
  }

  async resetPassword(userId: string, oldPassword: string, newPassword: string) {
    const db = this.firebaseService.firestore;
    const userRef = db.collection('users').doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      throw new BadRequestException('User tidak ditemukan');
    }

    const userData = userDoc.data()!;
    const isPasswordValid = await bcrypt.compare(oldPassword, userData.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Password lama salah');
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await userRef.update({
      passwordHash: newHash,
      isFirstLogin: false,
      updatedAt: this.firebaseService.Timestamp.now(),
    });

    return { message: 'Password berhasil diubah' };
  }

  async validateUser(userId: string) {
    const db = this.firebaseService.firestore;
    const userDoc = await db.collection('users').doc(userId).get();

    if (!userDoc.exists) {
      throw new UnauthorizedException('User tidak ditemukan');
    }

    const data = userDoc.data()!;
    return {
      id: userDoc.id,
      identifier: data.identifier,
      name: data.name,
      role: data.role as Role,
      isFirstLogin: data.isFirstLogin,
      classId: data.classId || null,
    };
  }
}
