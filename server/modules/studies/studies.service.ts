import { ConflictError, NotFoundError } from "@/server/shared/errors";
import {
  createStudy as createRow,
  deleteStudy as deleteRow,
  findStudyById,
  findStudyByName,
  isStudyAssignedToAnyGroup,
  listStudies,
  updateStudy as updateRow,
} from "./studies.repository";
import {
  createStudySchema,
  updateStudySchema,
  type CreateStudyInput,
  type UpdateStudyInput,
} from "./studies.schema";
import type { Study } from "./studies.types";

const NOT_FOUND_MESSAGE = "No s'ha trobat l'estudi.";

export async function getStudies(): Promise<Study[]> {
  return listStudies();
}

export async function getStudyById(id: string): Promise<Study | null> {
  return findStudyById(id);
}

async function assertNameAvailable(name: string, excludeId?: string): Promise<void> {
  const owner = await findStudyByName(name);
  if (owner && owner.id !== excludeId) {
    throw new ConflictError("Ja existeix un estudi amb aquest nom.");
  }
}

export async function createStudy(input: CreateStudyInput): Promise<Study> {
  const parsed = createStudySchema.parse(input);
  await assertNameAvailable(parsed.name);
  return createRow(parsed);
}

export async function updateStudy(id: string, input: UpdateStudyInput): Promise<Study> {
  const parsed = updateStudySchema.parse(input);
  await assertNameAvailable(parsed.name, id);
  const study = await updateRow(id, parsed);
  if (!study) throw new NotFoundError(NOT_FOUND_MESSAGE);
  return study;
}

export async function deleteStudy(id: string): Promise<void> {
  const study = await findStudyById(id);
  if (!study) throw new NotFoundError(NOT_FOUND_MESSAGE);

  if (await isStudyAssignedToAnyGroup(id)) {
    throw new ConflictError(
      "No es pot esborrar: l'estudi està assignat a un o més grups; canvia'ls d'estudi primer.",
    );
  }

  await deleteRow(id);
}
