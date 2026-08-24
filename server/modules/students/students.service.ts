import { NotFoundError, ValidationError } from "@/server/shared/errors";
import {
  bulkRemove as bulkRemoveRow,
  clearPhoto as clearPhotoRow,
  create as createRow,
  getInGroup,
  getPhoto as getPhotoRow,
  listByGroup,
  moveStudents as moveStudentsRow,
  remove as removeRow,
  setPhoto as setPhotoRow,
  setPromotes as setPromotesRow,
  update as updateRow,
} from "./students.repository";
import {
  bulkDeleteStudentsSchema,
  createStudentSchema,
  moveStudentsSchema,
  updateStudentSchema,
  type BulkDeleteStudentsInput,
  type CreateStudentInput,
  type MoveStudentsInput,
  type UpdateStudentInput,
} from "./students.schema";
import type { Student, StudentPhoto } from "./students.types";

// Photo upload limits. Format is decided from the file's actual content (magic
// bytes), not the client-declared content type, which the client controls.
const MAX_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB

const NOT_FOUND_MESSAGE = "No s'ha trobat l'alumne.";

export async function getStudents(groupId: string): Promise<Student[]> {
  return listByGroup(groupId);
}

export async function getStudent(groupId: string, studentId: string): Promise<Student> {
  const student = await getInGroup(groupId, studentId);
  if (!student) throw new NotFoundError(NOT_FOUND_MESSAGE);
  return student;
}

export async function createStudent(
  groupId: string,
  input: CreateStudentInput,
): Promise<Student> {
  const parsed = createStudentSchema.parse(input);
  return createRow(groupId, parsed);
}

export async function updateStudent(
  groupId: string,
  studentId: string,
  input: UpdateStudentInput,
): Promise<Student> {
  const parsed = updateStudentSchema.parse(input);
  const student = await updateRow(groupId, studentId, parsed);
  if (!student) throw new NotFoundError(NOT_FOUND_MESSAGE);
  return student;
}

export async function deleteStudent(groupId: string, studentId: string): Promise<void> {
  const deleted = await removeRow(groupId, studentId);
  if (!deleted) throw new NotFoundError(NOT_FOUND_MESSAGE);
}

/**
 * Hard-deletes a set of students, scoped to `groupId`, all or nothing. The
 * repository re-validates group membership inside its own transaction.
 */
export async function bulkDeleteStudents(
  groupId: string,
  input: BulkDeleteStudentsInput,
): Promise<void> {
  const parsed = bulkDeleteStudentsSchema.parse(input);

  const result = await bulkRemoveRow(groupId, parsed.studentIds);
  if (!result.ok) {
    throw new ValidationError("Algun dels alumnes seleccionats no pertany a aquest grup.");
  }
}

export async function setStudentPromotes(
  groupId: string,
  studentId: string,
  promotes: boolean,
): Promise<void> {
  const updated = await setPromotesRow(groupId, studentId, promotes);
  if (!updated) throw new NotFoundError(NOT_FOUND_MESSAGE);
}

/**
 * Moves students from `originGroupId` to another group, admin-only, all or
 * nothing. Rejects a destination equal to the origin before touching the
 * database; the repository re-validates origin membership and destination
 * existence inside its transaction.
 */
export async function moveStudentsToGroup(
  originGroupId: string,
  input: MoveStudentsInput,
): Promise<void> {
  const parsed = moveStudentsSchema.parse(input);

  if (parsed.destinationGroupId === originGroupId) {
    throw new ValidationError("El grup de destinació ha de ser diferent del grup d'origen.");
  }

  const result = await moveStudentsRow(
    originGroupId,
    parsed.studentIds,
    parsed.destinationGroupId,
  );

  if (!result.ok) {
    if (result.reason === "students-not-in-origin") {
      throw new ValidationError("Algun dels alumnes seleccionats no pertany a aquest grup.");
    }
    throw new NotFoundError("No s'ha trobat el grup de destinació.");
  }
}

/**
 * Validates an uploaded photo by its real content (magic bytes) and size,
 * returning the sniffed mime to store. Throws a ValidationError with a plain
 * Catalan message when the file is not a JPEG/PNG or exceeds the size limit.
 */
export function validatePhoto(bytes: Buffer): StudentPhoto {
  if (bytes.length > MAX_PHOTO_BYTES) {
    throw new ValidationError("La foto supera el límit de mida (2 MB).");
  }

  const mime = sniffImageMime(bytes);
  if (!mime) {
    throw new ValidationError("La foto ha de ser JPG o PNG.");
  }

  return { bytes, mime };
}

function sniffImageMime(bytes: Buffer): "image/jpeg" | "image/png" | null {
  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && PNG_SIGNATURE.every((b, i) => bytes[i] === b)) {
    return "image/png";
  }
  return null;
}

export async function getStudentPhoto(
  groupId: string,
  studentId: string,
): Promise<StudentPhoto> {
  const photo = await getPhotoRow(groupId, studentId);
  if (!photo) throw new NotFoundError("Aquest alumne no té foto.");
  return photo;
}

export async function setStudentPhoto(
  groupId: string,
  studentId: string,
  bytes: Buffer,
): Promise<void> {
  const photo = validatePhoto(bytes);
  const updated = await setPhotoRow(groupId, studentId, photo);
  if (!updated) throw new NotFoundError(NOT_FOUND_MESSAGE);
}

export async function clearStudentPhoto(groupId: string, studentId: string): Promise<void> {
  const cleared = await clearPhotoRow(groupId, studentId);
  if (!cleared) throw new NotFoundError(NOT_FOUND_MESSAGE);
}
