import { beforeEach, describe, expect, it, vi } from "vitest";
import { ConflictError, ValidationError } from "@/server/shared/errors";
import * as repository from "./competencies.repository";
import {
  createCompetency,
  deleteCompetency,
  saveGroupSet,
} from "./competencies.service";
import type { Competency } from "./competencies.types";

vi.mock("./competencies.repository");

const COMP: Competency = { id: "c1", name: "Comunicació", description: null };
const GROUP_ID = "group-1";

describe("createCompetency", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("creates when the name is available", async () => {
    vi.mocked(repository.findCompetencyByName).mockResolvedValue(null);
    vi.mocked(repository.createCompetency).mockResolvedValue(COMP);

    await createCompetency({ name: "Comunicació", description: null });

    expect(repository.createCompetency).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Comunicació" }),
    );
  });

  it("rejects a duplicate name", async () => {
    vi.mocked(repository.findCompetencyByName).mockResolvedValue(COMP);

    await expect(
      createCompetency({ name: "Comunicació", description: null }),
    ).rejects.toThrow(ConflictError);
    expect(repository.createCompetency).not.toHaveBeenCalled();
  });
});

describe("deleteCompetency", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("blocks deleting a competency assigned to a group", async () => {
    vi.mocked(repository.findCompetencyById).mockResolvedValue(COMP);
    vi.mocked(repository.isAssignedToAnyGroup).mockResolvedValue(true);

    await expect(deleteCompetency("c1")).rejects.toThrow(ConflictError);
    expect(repository.deleteCompetency).not.toHaveBeenCalled();
  });

  it("deletes an unassigned competency", async () => {
    vi.mocked(repository.findCompetencyById).mockResolvedValue(COMP);
    vi.mocked(repository.isAssignedToAnyGroup).mockResolvedValue(false);

    await deleteCompetency("c1");
    expect(repository.deleteCompetency).toHaveBeenCalledWith("c1");
  });
});

describe("saveGroupSet weight invariant", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(repository.countExistingCompetencies).mockImplementation(async (ids) => ids.length);
    vi.mocked(repository.replaceGroupCompetencies).mockResolvedValue(undefined);
  });

  it("accepts an empty set (a group without competencies)", async () => {
    await saveGroupSet(GROUP_ID, { items: [] });
    expect(repository.replaceGroupCompetencies).toHaveBeenCalledWith(GROUP_ID, []);
  });

  it("accepts a non-empty set summing to 100", async () => {
    const items = [
      { competencyId: "11111111-1111-1111-1111-111111111111", weight: 60 },
      { competencyId: "22222222-2222-2222-2222-222222222222", weight: 40 },
    ];
    await saveGroupSet(GROUP_ID, { items });
    expect(repository.replaceGroupCompetencies).toHaveBeenCalledWith(GROUP_ID, items);
  });

  it("rejects a set not summing to 100 and writes nothing", async () => {
    const items = [
      { competencyId: "11111111-1111-1111-1111-111111111111", weight: 60 },
      { competencyId: "22222222-2222-2222-2222-222222222222", weight: 30 },
    ];
    await expect(saveGroupSet(GROUP_ID, { items })).rejects.toThrow(ValidationError);
    expect(repository.replaceGroupCompetencies).not.toHaveBeenCalled();
  });

  it("rejects a duplicate competency in the set", async () => {
    const items = [
      { competencyId: "11111111-1111-1111-1111-111111111111", weight: 50 },
      { competencyId: "11111111-1111-1111-1111-111111111111", weight: 50 },
    ];
    await expect(saveGroupSet(GROUP_ID, { items })).rejects.toThrow(ValidationError);
    expect(repository.replaceGroupCompetencies).not.toHaveBeenCalled();
  });

  it("rejects an out-of-range weight", async () => {
    const items = [{ competencyId: "11111111-1111-1111-1111-111111111111", weight: 0 }];
    await expect(saveGroupSet(GROUP_ID, { items })).rejects.toThrow();
    expect(repository.replaceGroupCompetencies).not.toHaveBeenCalled();
  });

  it("rejects a set referencing a competency that does not exist", async () => {
    vi.mocked(repository.countExistingCompetencies).mockResolvedValue(1);
    const items = [
      { competencyId: "11111111-1111-1111-1111-111111111111", weight: 50 },
      { competencyId: "22222222-2222-2222-2222-222222222222", weight: 50 },
    ];
    await expect(saveGroupSet(GROUP_ID, { items })).rejects.toThrow(ValidationError);
    expect(repository.replaceGroupCompetencies).not.toHaveBeenCalled();
  });
});
