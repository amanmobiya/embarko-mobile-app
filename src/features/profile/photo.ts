import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

/** The longest side of the photo that is sent. A face is never shown larger than this. */
const SIDE = 512;

/**
 * Pick a photo from the phone and make it ready to send: a square crop the
 * member chooses, shrunk once to 512 px and saved as a JPG. That keeps the
 * upload small (well under the API's 2 MB) however large the original is.
 *
 * It is one action the member starts, off the main flow, so this is the one
 * place the app works on an image (build guide, section 9).
 *
 * Returns null when they back out without choosing.
 */
export async function pickPhoto(): Promise<{ type: string; data: string } | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: 'images',
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
  });
  if (picked.canceled || !picked.assets[0]) return null;

  const context = ImageManipulator.manipulate(picked.assets[0].uri);
  context.resize({ width: SIDE, height: SIDE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85, base64: true });
  if (!saved.base64) throw new Error('That image couldn’t be opened. Try another one.');
  return { type: 'image/jpeg', data: saved.base64 };
}
