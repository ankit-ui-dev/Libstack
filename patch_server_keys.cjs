const fs = require('fs');
let code = fs.readFileSync('server.ts', 'utf8');

const oldLibKeys = `async function getLibraryRazorpayKeys(libraryId: string) {
  try {
    const database = getDb();
    const libDoc = await database.collection("libraries").doc(libraryId).get();
    if (libDoc.exists) {
      const data = libDoc.data();
      if (data?.razorpayKeyId && data?.razorpayKeySecret) {
        return { key_id: data.razorpayKeyId, key_secret: data.razorpayKeySecret, webhook_secret: data.razorpayWebhookSecret };
      }
    }
  } catch (err) {
    console.error("Error fetching library razorpay keys:", err);
  }
  return null;
}`;

const newLibKeys = `async function getLibraryRazorpayKeys(libraryId: string) {
  try {
    const database = getDb();
    const libDoc = await database.collection("libraries").doc(libraryId).get();
    if (!libDoc.exists) return null;
    const data = libDoc.data();
    
    // Check library_secrets collection
    const secretDoc = await database.collection("library_secrets").doc(libraryId).get();
    if (secretDoc.exists) {
      const secretData = secretDoc.data();
      if (data?.razorpayKeyId && secretData?.razorpayKeySecret) {
        return { 
          key_id: data.razorpayKeyId, 
          key_secret: secretData.razorpayKeySecret, 
          webhook_secret: secretData.razorpayWebhookSecret 
        };
      }
    }
    // Fallback for unmigrated data
    if (data?.razorpayKeyId && data?.razorpayKeySecret) {
      return { key_id: data.razorpayKeyId, key_secret: data.razorpayKeySecret, webhook_secret: data.razorpayWebhookSecret };
    }
  } catch (err) {
    console.error("Error fetching library razorpay keys:", err);
  }
  return null;
}`;

code = code.replace(oldLibKeys, newLibKeys);
fs.writeFileSync('server.ts', code);
