import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import { initializeFirebase, getFirestore } from './config/firebase.config';

async function seed() {
  console.log('Initializing Firebase...');
  initializeFirebase();
  const db = getFirestore();

  // 1. Buat Super Admin
  console.log('Creating Super Admin...');
  const superAdminPassword = await bcrypt.hash('admin123', 10);
  const existingSuperAdmin = await db
    .collection('users')
    .where('identifier', '==', '99999999')
    .limit(1)
    .get();

  if (existingSuperAdmin.empty) {
    await db.collection('users').add({
      identifier: '99999999',
      name: 'Super Admin',
      role: 'SUPERADMIN',
      passwordHash: superAdminPassword,
      isFirstLogin: true,
      classId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('Super Admin created! (identifier: 99999999, password: admin123)');
  } else {
    console.log('Super Admin already exists, skipping...');
  }

  // 2. Buat Guru (Admin)
  console.log('Creating Guru...');
  const guruPassword = await bcrypt.hash('guru123', 10);
  const existingGuru = await db
    .collection('users')
    .where('identifier', '==', '11111111')
    .limit(1)
    .get();

  if (existingGuru.empty) {
    await db.collection('users').add({
      identifier: '11111111',
      name: 'Pak Budi Santoso',
      role: 'ADMIN',
      passwordHash: guruPassword,
      isFirstLogin: true,
      classId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('Guru created! (identifier: 11111111, password: guru123)');
  } else {
    console.log('Guru already exists, skipping...');
  }

  // 3. Buat Kelas dulu
  console.log('Creating Kelas...');
  const classSnap = await db.collection('classes').where('name', '==', '12 IPA 1').limit(1).get();
  let classId = '';

  if (classSnap.empty) {
    const classRef = await db.collection('classes').add({
      name: '12 IPA 1',
      academicYear: '2025/2026',
      createdAt: new Date(),
    });
    classId = classRef.id;
    console.log(`Kelas created! (id: ${classId})`);
  } else {
    classId = classSnap.docs[0].id;
    console.log(`Kelas already exists (id: ${classId})`);
  }

  // 4. Buat Murid (User) dengan classId
  console.log('Creating Murid...');
  const muridPassword = await bcrypt.hash('murid123', 10);
  const existingMurid = await db
    .collection('users')
    .where('identifier', '==', '22222222')
    .limit(1)
    .get();

  if (existingMurid.empty) {
    await db.collection('users').add({
      identifier: '22222222',
      name: 'Ani Wijaya',
      role: 'USER',
      passwordHash: muridPassword,
      isFirstLogin: true,
      classId: classId,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('Murid created! (identifier: 22222222, password: murid123)');
  } else {
    console.log('Murid already exists, skipping...');
  }

  console.log('\n=== SEED COMPLETE ===');
  console.log('Akun yang dibuat:');
  console.log('─────────────────────────────────');
  console.log('Super Admin | NIK: 99999999 | Pass: admin123');
  console.log('Guru (Admin)| NIK: 11111111 | Pass: guru123');
  console.log('Murid       | NIS: 22222222 | Pass: murid123');
  console.log('─────────────────────────────────');
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
