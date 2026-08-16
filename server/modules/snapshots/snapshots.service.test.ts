import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, NotFoundError } from "@/server/shared/errors";
import * as repository from "./snapshots.repository";
import { deleteSnapshot, restoreSnapshot, viewSnapshot } from "./snapshots.service";

vi.mock("./snapshots.repository");

const GROUP_ID = "group-1";
const SNAP_ID = "snap-1";

describe("viewSnapshot", () => {
  beforeEach(() => vi.resetAllMocks());

  it("throws NotFound when the snapshot is not the group's", async () => {
    vi.mocked(repository.getSnapshot).mockResolvedValue(null);
    await expect(viewSnapshot(GROUP_ID, SNAP_ID)).rejects.toThrow(NotFoundError);
  });

  it("builds the historical matrix with finals from stored weights and a restorable flag", async () => {
    vi.mocked(repository.getSnapshot).mockResolvedValue({
      date: "2026-06-01",
      columns: [
        { competency_id: "a", competency_name: "Comunicació", weight: 60 },
        { competency_id: "b", competency_name: "Autonomia", weight: 40 },
      ],
      grades: [
        { student_id: "s1", first_name: "Aina", last_name: "Roca", competency_name: "Comunicació", grade: 8 },
        { student_id: "s1", first_name: "Aina", last_name: "Roca", competency_name: "Autonomia", grade: 6.5 },
      ],
    });
    vi.mocked(repository.currentCompetencyIds).mockResolvedValue(["a", "b"]);

    const view = await viewSnapshot(GROUP_ID, SNAP_ID);

    expect(view.columns).toHaveLength(2);
    expect(view.rows[0].final).toEqual({ raw: 7.4, rounded: 7 });
    expect(view.restorable).toBe(true);
  });

  it("marks the snapshot not restorable when competencies differ", async () => {
    vi.mocked(repository.getSnapshot).mockResolvedValue({
      date: "2026-06-01",
      columns: [{ competency_id: "a", competency_name: "Comunicació", weight: 100 }],
      grades: [],
    });
    vi.mocked(repository.currentCompetencyIds).mockResolvedValue(["a", "b"]);

    const view = await viewSnapshot(GROUP_ID, SNAP_ID);
    expect(view.restorable).toBe(false);
  });
});

describe("restoreSnapshot", () => {
  beforeEach(() => vi.resetAllMocks());

  it("throws NotFound when the snapshot isn't the group's", async () => {
    vi.mocked(repository.snapshotBelongsToGroup).mockResolvedValue(false);
    await expect(restoreSnapshot(GROUP_ID, SNAP_ID)).rejects.toThrow(NotFoundError);
    expect(repository.restore).not.toHaveBeenCalled();
  });

  it("throws Conflict and does not restore when competencies don't match", async () => {
    vi.mocked(repository.snapshotBelongsToGroup).mockResolvedValue(true);
    vi.mocked(repository.snapshotCompetencyIds).mockResolvedValue(["a"]);
    vi.mocked(repository.currentCompetencyIds).mockResolvedValue(["a", "b"]);

    await expect(restoreSnapshot(GROUP_ID, SNAP_ID)).rejects.toThrow(ConflictError);
    expect(repository.restore).not.toHaveBeenCalled();
  });

  it("restores when the snapshot's competencies match the group's", async () => {
    vi.mocked(repository.snapshotBelongsToGroup).mockResolvedValue(true);
    vi.mocked(repository.snapshotCompetencyIds).mockResolvedValue(["b", "a"]);
    vi.mocked(repository.currentCompetencyIds).mockResolvedValue(["a", "b"]);
    vi.mocked(repository.restore).mockResolvedValue(undefined);

    await restoreSnapshot(GROUP_ID, SNAP_ID);
    expect(repository.restore).toHaveBeenCalledWith(GROUP_ID, SNAP_ID);
  });
});

describe("deleteSnapshot", () => {
  beforeEach(() => vi.resetAllMocks());

  it("throws NotFound when nothing was deleted", async () => {
    vi.mocked(repository.deleteSnapshotRow).mockResolvedValue(false);
    await expect(deleteSnapshot(GROUP_ID, SNAP_ID)).rejects.toThrow(NotFoundError);
  });

  it("resolves when the snapshot was deleted", async () => {
    vi.mocked(repository.deleteSnapshotRow).mockResolvedValue(true);
    await expect(deleteSnapshot(GROUP_ID, SNAP_ID)).resolves.toBeUndefined();
    expect(repository.deleteSnapshotRow).toHaveBeenCalledWith(GROUP_ID, SNAP_ID);
  });
});
