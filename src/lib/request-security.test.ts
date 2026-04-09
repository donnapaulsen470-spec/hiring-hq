import assert from "node:assert/strict";
import test from "node:test";

import { getRequestOrigin } from "@/lib/request-security";

test("getRequestOrigin prefers forwarded host and proto", () => {
  const request = new Request("http://127.0.0.1:3001/api/auth/login", {
    headers: {
      "x-forwarded-host": "localhost:3002",
      "x-forwarded-proto": "http",
      host: "127.0.0.1:3001",
    },
  });

  assert.equal(getRequestOrigin(request), "http://localhost:3002");
});

test("getRequestOrigin falls back to the request url origin", () => {
  const request = new Request("http://localhost:3002/api/auth/login");

  assert.equal(getRequestOrigin(request), "http://localhost:3002");
});
