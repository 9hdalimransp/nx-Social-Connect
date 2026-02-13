
import { db } from '../firebase';
import { doc, getDoc } from 'firebase/firestore';

// This is a default fallback key to ensure the app works out-of-the-box.
// Admin-defined keys in Firestore will always take precedence if they exist.
const FALLBACK_IMGBB_KEY = "cc726895697626943807a4a98440938b";

/**
 * Uploads a file to ImgBB using keys stored in the database.
 * If multiple keys exist, one is selected randomly.
 * If no keys are found in DB, it uses a fallback key.
 */
export const uploadToImgBD = async (file: File, specificKey?: string): Promise<string | null> => {
  try {
    let apiKey = specificKey;
    
    if (!apiKey) {
      const settingsDoc = await getDoc(doc(db, 'system', 'settings'));
      const settingsData = settingsDoc.exists() ? settingsDoc.data() : null;
      const adminKeys: string[] = settingsData?.imgbdApiKeys || [];

      if (adminKeys.length > 0) {
        // Select a random key from the admin-defined keys
        apiKey = adminKeys[Math.floor(Math.random() * adminKeys.length)];
      } else {
        // Use fallback key if no keys are set in the Admin Panel
        console.warn('No ImgBB API keys found in Admin Panel. Using fallback key.');
        apiKey = FALLBACK_IMGBB_KEY;
      }
    }

    const formData = new FormData();
    formData.append('image', file);
    formData.append('key', apiKey);

    const response = await fetch('https://api.imgbb.com/1/upload', {
      method: 'POST',
      body: formData,
    });

    const data = await response.json();
    if (data.success) {
      return data.data.url;
    } else {
      console.error('ImgBB API error:', data);
      // If the admin key fails, try one more time with the fallback key
      if (apiKey !== FALLBACK_IMGBB_KEY) {
        return uploadToImgBD(file, FALLBACK_IMGBB_KEY);
      }
      return null;
    }
  } catch (error) {
    console.error('Image upload failed:', error);
    return null;
  }
};
