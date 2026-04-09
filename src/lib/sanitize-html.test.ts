import assert from "node:assert/strict";
import test from "node:test";

import { sanitizeHtml } from "@/lib/sanitize-html";

test("sanitizeHtml removes active content and keeps safe markup", () => {
  const input = `
    <div onclick="alert('xss')">
      <script>alert("xss")</script>
      <a href="javascript:alert('xss')">Click me</a>
      <iframe src="https://evil.test/embed"></iframe>
      <form action="/submit"><input name="email" /></form>
      <p>Safe <strong>content</strong>.</p>
    </div>
  `;

  const output = sanitizeHtml(input);

  assert.doesNotMatch(output, /<script/i);
  assert.doesNotMatch(output, /\sonclick=/i);
  assert.doesNotMatch(output, /javascript:/i);
  assert.doesNotMatch(output, /<iframe/i);
  assert.doesNotMatch(output, /<form/i);
  assert.match(output, /<p>Safe <strong>content<\/strong>\.<\/p>/i);
});

test("sanitizeHtml strips unsafe url attributes across common elements", () => {
  const input = `
    <img src="javascript:alert('xss')" />
    <button formaction="javascript:alert('xss')">Go</button>
    <object data="https://evil.test/object"></object>
    <embed src="https://evil.test/embed" />
  `;

  const output = sanitizeHtml(input);

  assert.doesNotMatch(output, /\ssrc="javascript:/i);
  assert.doesNotMatch(output, /\sformaction="javascript:/i);
  assert.doesNotMatch(output, /<object/i);
  assert.doesNotMatch(output, /<embed/i);
});
