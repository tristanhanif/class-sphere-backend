import { Injectable, OnModuleInit } from '@nestjs/common';
import { initializeFirebase, getFirestore, getStorage } from '../../config/firebase.config';
import { App } from 'firebase-admin/app';
import { Firestore, Timestamp, FieldValue } from 'firebase-admin/firestore';
import { Storage } from 'firebase-admin/storage';

@Injectable()
export class FirebaseService implements OnModuleInit {
  private app: App;
  private _firestore: Firestore;
  private _storage: Storage;
  private _bucket: any;

  onModuleInit() {
    this.app = initializeFirebase();
    this._firestore = getFirestore();
    this._storage = getStorage();
    this._bucket = this._storage.bucket();
  }

  get firestore(): Firestore {
    return this._firestore;
  }

  get storage(): Storage {
    return this._storage;
  }

  get bucket(): any {
    return this._bucket;
  }

  getFieldValue(): typeof FieldValue {
    return FieldValue;
  }

  get Timestamp(): typeof Timestamp {
    return Timestamp;
  }
}
