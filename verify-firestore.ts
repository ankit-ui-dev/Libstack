import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import firebaseConfig from './firebase-applet-config.json';

async function verify() {
  console.log(`[VERIFY] Project: ${firebaseConfig.projectId}`);
  console.log(`[VERIFY] Database: ${firebaseConfig.firestoreDatabaseId}`);

  try {
    initializeApp({
      projectId: firebaseConfig.projectId,
    });

    const db = getFirestore(firebaseConfig.firestoreDatabaseId);
    
    console.log('[VERIFY] Attempting to list collections...');
    const collections = await db.listCollections();
    console.log(`[VERIFY] Success! Found ${collections.length} collections.`);
    
    for (const col of collections) {
      console.log(`[VERIFY] - ${col.id}`);
    }

  } catch (error: any) {
    console.error('[VERIFY] Failed with error:');
    if (error.code === 7 || (error.message && error.message.includes('PERMISSION_DENIED'))) {
      console.error('Status: PERMISSION_DENIED');
      if (error.message && error.message.includes('Cloud Firestore API has not been used')) {
        console.error('Status: Firestore API is NOT enabled.');
      } else {
        console.error(`Message: ${error.message}`);
        console.error('Status: Permissions issue or Database does not exist.');
      }
    } else {
      console.error(error);
    }
  }
}

verify();
