import sharp from "sharp";

// Avatars render at most ~72 px in the UI. 256 px keeps them crisp on
// high-DPI screens while shrinking a multi-megabyte upload to a few dozen KB.
const AVATAR_SIZE = 256;

// WebP quality. 80 is visually indistinguishable at avatar size and compresses
// far harder than the original PNG/JPEG a phone camera produces.
const WEBP_QUALITY = 80;

// Take the raw bytes of an uploaded image and return a small, normalized
// version to store in the user document
export async function processProfilePicture(buffer) {
  const data = await sharp(buffer)
    // Apply the camera's EXIF rotation first, then drop the metadata (the
    // resize below strips it) so a portrait phone photo isn't stored sideways.
    .rotate()
    .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "centre" })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();

  return { data, contentType: "image/webp" };
}
