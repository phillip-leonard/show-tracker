/**
 * Uploading a profile photo from this device (5.60.55). The picture is
 * resized here to PROFILE_PHOTO_SIZE on its longest side and saved as a
 * JPEG at profilePhotos/{uid}/avatar.jpg (lib/profilePhotoPath.js), which
 * storage.rules lets only the account itself write. The answer is the
 * download URL to save as photoURL, with a version so a browser that has the
 * old picture cached shows the new one.
 */

import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/lib/firebase';
import { profilePhotoPath, PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_SIZE } from '@/lib/profilePhotoPath';

export function profilePhotoProblem(file) {
  if (!file) return 'Choose a picture.';
  if (!String(file.type || '').startsWith('image/')) return 'That file isn’t a picture.';
  return null;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That picture couldn’t be opened. Try a JPEG or PNG.')); };
    img.src = url;
  });
}

/** A square-cropped JPEG of the picture, PROFILE_PHOTO_SIZE across at most. */
async function squareJpeg(file) {
  const img = await loadImage(file);
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  if (!side) throw new Error('That picture couldn’t be opened. Try a JPEG or PNG.');
  const out = Math.min(side, PROFILE_PHOTO_SIZE);
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d');
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, out, out);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) throw new Error('That picture couldn’t be prepared. Please try another.');
  return blob;
}

export async function uploadProfilePhoto(file, uid) {
  const problem = profilePhotoProblem(file);
  if (problem) throw new Error(problem);
  const path = profilePhotoPath(uid);
  if (!path) throw new Error('Please sign in again to upload.');
  const blob = await squareJpeg(file);
  if (blob.size >= PROFILE_PHOTO_MAX_BYTES) throw new Error('That picture is too large.');
  const target = ref(storage, path);
  await uploadBytes(target, blob, { contentType: 'image/jpeg', cacheControl: 'public, max-age=86400' });
  const url = await getDownloadURL(target);
  return `${url}${url.includes('?') ? '&' : '?'}v=${Date.now()}`;
}
