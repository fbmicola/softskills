import { listUsers } from "@/server/modules/users/users.service";
import { getStudyById } from "@/server/modules/studies/studies.service";
import { ConflictError } from "@/server/shared/errors";
import {
  addObserver as addObserverRow,
  createGroup as createGroupRow,
  deleteGroup as deleteGroupRow,
  findGroupById,
  findGroupByCode,
  findGroupByName,
  isGroupTutor,
  listGroups as listGroupsRows,
  listGroupsForUser,
  listObserversForGroup,
  removeObserver,
  updateGroup as updateGroupRow,
} from "./groups.repository";
import {
  addObserverSchema,
  createGroupSchema,
  updateGroupSchema,
  type AddObserverInput,
  type CreateGroupInput,
  type UpdateGroupInput,
} from "./groups.schema";
import type { Group, GroupSummary, ObserverCandidate, ObserverSummary } from "./groups.types";

export async function listGroups(): Promise<GroupSummary[]> {
  return listGroupsRows();
}

export async function getGroupById(id: string): Promise<Group | null> {
  return findGroupById(id);
}

/**
 * The groups the given user can access — those they tutor or observe — for
 * their own "els meus grups" navigation. Scoped to the user's own id; returns
 * no group on which they have no role.
 */
export async function getGroupsForUser(userId: string): Promise<GroupSummary[]> {
  return listGroupsForUser(userId);
}

export async function listObservers(groupId: string): Promise<ObserverSummary[]> {
  return listObserversForGroup(groupId);
}

/**
 * Users eligible to be added as an observer of the group (neither its tutor
 * nor already one of its observers), trimmed to id + name only — never the
 * full user record — regardless of whether the caller is an admin or a
 * tutor.
 */
export async function listObserverCandidates(groupId: string): Promise<ObserverCandidate[]> {
  const group = await findGroupById(groupId);
  if (!group) throw new ConflictError("No s'ha trobat el grup.");

  const [observers, users] = await Promise.all([listObserversForGroup(groupId), listUsers()]);
  const excluded = new Set([group.tutorId, ...observers.map((o) => o.id)]);

  return users
    .filter((user) => !excluded.has(user.id))
    .map((user) => ({ id: user.id, name: `${user.firstName} ${user.lastName}` }));
}

async function assertCodeAvailable(code: string, excludeGroupId?: string): Promise<void> {
  const owner = await findGroupByCode(code);
  if (owner && owner.id !== excludeGroupId) {
    throw new ConflictError("Ja existeix un grup amb aquest codi.");
  }
}

async function assertNameAvailable(name: string, excludeGroupId?: string): Promise<void> {
  const owner = await findGroupByName(name);
  if (owner && owner.id !== excludeGroupId) {
    throw new ConflictError("Ja existeix un grup amb aquest nom.");
  }
}

/**
 * Looks up the selected study and checks the level is within its
 * 1..num_courses range. Throws a Catalan `ConflictError` if the study
 * doesn't exist, or a message stating the valid range if the level is out
 * of bounds.
 */
async function assertLevelWithinStudyRange(studyId: string, level: number): Promise<void> {
  const study = await getStudyById(studyId);
  if (!study) throw new ConflictError("No s'ha trobat l'estudi seleccionat.");

  if (level < 1 || level > study.numCourses) {
    throw new ConflictError(
      `El nivell ha d'estar entre 1 i ${study.numCourses} per a l'estudi ${study.name}.`,
    );
  }
}

export async function createGroup(input: CreateGroupInput): Promise<Group> {
  const parsed = createGroupSchema.parse(input);
  await assertCodeAvailable(parsed.code);
  await assertNameAvailable(parsed.name);
  await assertLevelWithinStudyRange(parsed.studyId, parsed.level);

  return createGroupRow({
    name: parsed.name,
    code: parsed.code,
    classroom: parsed.classroom,
    tutorId: parsed.tutorId,
    studyId: parsed.studyId,
    level: parsed.level,
  });
}

export async function updateGroup(groupId: string, input: UpdateGroupInput): Promise<Group> {
  const parsed = updateGroupSchema.parse(input);
  await assertCodeAvailable(parsed.code, groupId);
  await assertNameAvailable(parsed.name, groupId);
  await assertLevelWithinStudyRange(parsed.studyId, parsed.level);

  const group = await updateGroupRow(groupId, {
    name: parsed.name,
    code: parsed.code,
    classroom: parsed.classroom,
    tutorId: parsed.tutorId,
    studyId: parsed.studyId,
    level: parsed.level,
  });

  // The tutor cannot also be recorded as an observer of this group.
  await removeObserver(groupId, parsed.tutorId);

  return group;
}

export async function deleteGroup(groupId: string): Promise<void> {
  await deleteGroupRow(groupId);
}

export async function addObserver(groupId: string, input: AddObserverInput): Promise<void> {
  const parsed = addObserverSchema.parse(input);

  const group = await findGroupById(groupId);
  if (!group) throw new ConflictError("No s'ha trobat el grup.");

  const alreadyTutor = await isGroupTutor(parsed.userId, groupId);
  if (alreadyTutor) {
    throw new ConflictError("El tutor d'un grup no pot ser també observador d'aquest mateix grup.");
  }

  await addObserverRow(groupId, parsed.userId);
}

export async function removeObserverFromGroup(groupId: string, userId: string): Promise<void> {
  await removeObserver(groupId, userId);
}
