/**
 * Where an uploaded profile photo lives in Storage (5.60.59). One file per
 * account, replaced on every upload, so deleting an account removes it by
 * name (netlify/functions/lib/userDataPurge.js) and storage.rules can allow
 * exactly this path. CommonJS: the app and the functions require it.
 */

const PROFILE_PHOTO_FILE = 'avatar.jpg';
const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
// The longest side after the device resizes it; an avatar is never shown
// larger than this.
const PROFILE_PHOTO_SIZE = 512;

function profilePhotoPath(uid) {
  if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return null;
  return `profilePhotos/${uid}/${PROFILE_PHOTO_FILE}`;
}

module.exports = { PROFILE_PHOTO_FILE, PROFILE_PHOTO_MAX_BYTES, PROFILE_PHOTO_SIZE, profilePhotoPath };
