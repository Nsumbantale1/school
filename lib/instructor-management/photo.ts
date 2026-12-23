import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";

export const INSTRUCTOR_PHOTOS_DIR = path.join(process.cwd(), "public", "instructor-photos");

const MAX_BYTES = 3 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/jpg"];

export async function saveInstructorPhoto(
  instructorId: number,
  file: File,
): Promise<{ path: string } | { error: string }> {
  if (!file || file.size === 0) return { error: "Please choose a photo." };
  if (!ALLOWED_TYPES.includes(file.type)) return { error: "Photo must be PNG, JPEG, or WebP." };
  if (file.size > MAX_BYTES) return { error: "Photo must be smaller than 3 MB." };

  await mkdir(INSTRUCTOR_PHOTOS_DIR, { recursive: true });
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const fileName = `instructor-${instructorId}-${Date.now()}.${ext}`;
  await writeFile(path.join(INSTRUCTOR_PHOTOS_DIR, fileName), Buffer.from(await file.arrayBuffer()));
  return { path: `/instructor-photos/${fileName}` };
}

export async function removeInstructorPhotoFile(photoPath: string | null | undefined) {
  if (!photoPath || !photoPath.startsWith("/instructor-photos/")) return;
  try {
    await unlink(path.join(INSTRUCTOR_PHOTOS_DIR, path.basename(photoPath)));
  } catch {
    // already gone
  }
}
