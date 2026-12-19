# Turn on the online database (Firebase Firestore)

The website uses browser storage until you paste Firebase settings into `js/firebase-config.js`.

1. Go to https://console.firebase.google.com and sign in with a Google account.
2. Click **Create a project** (or "Add project"), name it `campus-lost-found`, turn **off** Google Analytics, click **Create project**.
3. Left menu: **Build > Firestore Database > Create database**. Choose any location, then **Start in test mode**, then **Create**.
4. Open the **Rules** tab and replace everything with the text below, then click **Publish**:
   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /{document=**} {
         allow read, write: if true;
       }
     }
   }
   ```
   (This is fine for a course project. It is not secure for a real campus system.)
5. Click the gear icon > **Project settings**. Under **Your apps** click the web icon **</>**, give it a name, click **Register app**.
6. Copy the values inside `firebaseConfig = { ... }` into `js/firebase-config.js` (apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId).
7. Upload the changed file to GitHub (Add file > Upload files > commit). Wait 1-2 minutes. Open the live website, the footer will say "Data is stored in an online database (Firebase)".

In cloud mode there are no sample reports. Use the website to add your own.
