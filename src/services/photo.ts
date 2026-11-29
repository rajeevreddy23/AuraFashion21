import * as ImagePicker from 'expo-image-picker';
import { sanitizeImage } from './security';

/** Pick or take a photo, then strip EXIF/GPS and downsize on the device before upload. Throws a user-safe Error. */
export async function pickPhoto(camera = false): Promise<string | undefined> {
  if (camera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission needed');
  }
  const fn = camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const r = await fn({ mediaTypes: ['images'], quality: 0.9, allowsEditing: false, exif: false });
  if (r.canceled || !r.assets[0]) return;
  return sanitizeImage(r.assets[0].uri, r.assets[0]);
}
