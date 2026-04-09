import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOutcomeBaseWhere,
  buildOutcomeHref,
  buildOutcomeWhere,
  safeOutcomePlatform,
  safeOutcomeStatus,
} from "@/app/outcomes/outcomes-filters";

test("outcome filter helpers normalize status and platform values", () => {
  assert.equal(safeOutcomeStatus("rejected"), "rejected");
  assert.equal(safeOutcomeStatus("anything-else"), "hired");
  assert.equal(safeOutcomePlatform("meta"), "meta");
  assert.equal(safeOutcomePlatform("unknown"), "");
});

test("outcome filter helpers preserve all query params in the status href", () => {
  assert.equal(
    buildOutcomeHref({
      status: "rejected",
      query: "onkar",
      from: "2026-04-01",
      to: "2026-04-07",
      platform: "meta",
      roleId: "role-123",
      reason: "not a fit",
    }),
    "/outcomes?status=rejected&q=onkar&from=2026-04-01&to=2026-04-07&platform=meta&roleId=role-123&reason=not+a+fit",
  );
});

test("outcome filter helpers build the shared base where clause", () => {
  assert.deepEqual(
    buildOutcomeBaseWhere({
      query: "onkar",
      from: "2026-04-01",
      to: "2026-04-07",
      platform: "meta",
      roleId: "role-123",
    }),
    {
      deletedAt: null,
      OR: [
        { firstName: { contains: "onkar", mode: "insensitive" } },
        { lastName: { contains: "onkar", mode: "insensitive" } },
        { email: { contains: "onkar", mode: "insensitive" } },
      ],
      platform: "meta",
      roleId: "role-123",
      stageUpdatedAt: {
        gte: new Date("2026-04-01T00:00:00"),
        lte: new Date("2026-04-07T23:59:59"),
      },
    },
  );
});

test("outcome filter helpers build the expected Prisma where clause", () => {
  assert.deepEqual(
    buildOutcomeWhere({
      status: "rejected",
      query: "an",
      from: "2026-04-01",
      to: "2026-04-07",
      platform: "google",
      roleId: "unassigned",
      reason: "fit",
    }),
    {
      stage: "rejected",
      deletedAt: null,
      OR: [
        { firstName: { contains: "an", mode: "insensitive" } },
        { lastName: { contains: "an", mode: "insensitive" } },
        { email: { contains: "an", mode: "insensitive" } },
      ],
      platform: "google",
      roleId: null,
      stageUpdatedAt: {
        gte: new Date("2026-04-01T00:00:00"),
        lte: new Date("2026-04-07T23:59:59"),
      },
      stageHistory: {
        some: {
          toStage: "rejected",
          reason: {
            contains: "fit",
            mode: "insensitive",
          },
        },
      },
    },
  );
});
