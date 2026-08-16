import { ConflictError, NotFoundError, ValidationError } from "@/server/shared/errors";
import {
  countExistingCompetencies,
  createCompetency as createRow,
  deleteCompetency as deleteRow,
  findCompetencyById,
  findCompetencyByName,
  getGroupCompetencies,
  isAssignedToAnyGroup,
  listCompetencies,
  replaceGroupCompetencies,
  updateCompetency as updateRow,
} from "./competencies.repository";
import {
  createCompetencySchema,
  groupCompetencySetSchema,
  updateCompetencySchema,
  type CreateCompetencyInput,
  type GroupCompetencySetInput,
  type UpdateCompetencyInput,
} from "./competencies.schema";
import type { Competency, GroupCompetency } from "./competencies.types";

const NOT_FOUND_MESSAGE = "No s'ha trobat la capacitat.";

export async function getCompetencies(): Promise<Competency[]> {
  return listCompetencies();
}

async function assertNameAvailable(name: string, excludeId?: string): Promise<void> {
  const owner = await findCompetencyByName(name);
  if (owner && owner.id !== excludeId) {
    throw new ConflictError("Ja existeix una capacitat amb aquest nom.");
  }
}

export async function createCompetency(input: CreateCompetencyInput): Promise<Competency> {
  const parsed = createCompetencySchema.parse(input);
  await assertNameAvailable(parsed.name);
  return createRow(parsed);
}

export async function updateCompetency(
  id: string,
  input: UpdateCompetencyInput,
): Promise<Competency> {
  const parsed = updateCompetencySchema.parse(input);
  await assertNameAvailable(parsed.name, id);
  const competency = await updateRow(id, parsed);
  if (!competency) throw new NotFoundError(NOT_FOUND_MESSAGE);
  return competency;
}

export async function deleteCompetency(id: string): Promise<void> {
  const competency = await findCompetencyById(id);
  if (!competency) throw new NotFoundError(NOT_FOUND_MESSAGE);

  if (await isAssignedToAnyGroup(id)) {
    throw new ConflictError(
      "No es pot esborrar: la capacitat està assignada a un o més grups; treu-la d'aquests grups primer.",
    );
  }

  await deleteRow(id);
}

export async function getGroupSet(groupId: string): Promise<GroupCompetency[]> {
  return getGroupCompetencies(groupId);
}

/**
 * Validates and persists a group's whole competency set atomically. An empty
 * set is valid (sum 0). A non-empty set must have no duplicate competency ids,
 * every id must exist in the catalog, and the weights must sum to exactly 100.
 * On any violation nothing is written (the prior assignment is preserved).
 */
export async function saveGroupSet(
  groupId: string,
  input: GroupCompetencySetInput,
): Promise<void> {
  const parsed = groupCompetencySetSchema.parse(input);
  const { items } = parsed;

  if (items.length > 0) {
    const ids = items.map((item) => item.competencyId);
    const uniqueIds = new Set(ids);
    if (uniqueIds.size !== ids.length) {
      throw new ValidationError("Una capacitat no pot aparèixer dues vegades al grup.");
    }

    const existing = await countExistingCompetencies(ids);
    if (existing !== uniqueIds.size) {
      throw new ValidationError("Alguna capacitat seleccionada no existeix.");
    }

    const sum = items.reduce((total, item) => total + item.weight, 0);
    if (sum !== 100) {
      throw new ValidationError("Els pesos de les capacitats han de sumar 100%.");
    }
  }

  await replaceGroupCompetencies(groupId, items);
}
