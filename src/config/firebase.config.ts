import { initializeApp, cert, App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import * as path from 'path';
import * as fs from 'fs';

let firebaseApp: App;

export function initializeFirebase(): App {
  if (!firebaseApp) {
    const serviceAccountPath = path.join(
      process.cwd(),
      'serviceAccount.json',
    );

    const serviceAccount = JSON.parse(
      fs.readFileSync(serviceAccountPath, 'utf-8'),
    );

    firebaseApp = initializeApp({
      credential: cert(serviceAccount),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    });
  }
  return firebaseApp;
}

export function getFirebaseApp(): App {
  if (!firebaseApp) {
    return initializeFirebase();
  }
  return firebaseApp;
}

export { getFirestore, getStorage };
