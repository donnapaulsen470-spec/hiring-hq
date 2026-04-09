import assert from "node:assert/strict";
import test from "node:test";

import { buildSiblingApplicationLabelMap } from "@/components/hiring/pipeline-sibling-applications";

test("builds a compact sibling label from active applications on other roles", () => {
  const labelMap = buildSiblingApplicationLabelMap([
    {
      id: "current",
      email: "arif@example.com",
      roleId: "role-google-sr",
      platform: "google",
      level: "senior",
      role: { title: "Senior Google Ads Specialist - Growth" },
    },
    {
      id: "meta-primary",
      email: "arif@example.com",
      roleId: "role-meta-jr",
      platform: "meta",
      level: "junior",
      role: { title: "Junior Media Buyer - Meta" },
    },
    {
      id: "meta-duplicate",
      email: "arif@example.com",
      roleId: "role-meta-jr",
      platform: "meta",
      level: "junior",
      role: { title: "Junior Media Buyer - Meta" },
    },
    {
      id: "google-sibling",
      email: "arif@example.com",
      roleId: "role-google-jr",
      platform: "google",
      level: "junior",
      role: { title: "Junior Media Buyer - Google" },
    },
  ]);

  assert.equal(labelMap.get("current"), "Also: Jr Google +1");
});

test("prefers a compact role title when it fits", () => {
  const labelMap = buildSiblingApplicationLabelMap([
    {
      id: "current",
      email: "arif@example.com",
      roleId: "role-google-sr",
      platform: "google",
      level: "senior",
      role: { title: "Senior Google Ads Specialist - Growth" },
    },
    {
      id: "sibling",
      email: "arif@example.com",
      roleId: "role-meta-marketing",
      platform: "meta",
      level: "junior",
      role: { title: "Marketing Lead" },
    },
  ]);

  assert.equal(labelMap.get("current"), "Also: Marketing Lead");
});
