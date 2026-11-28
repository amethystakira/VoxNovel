import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";

let server: ReturnType<typeof app.listen>;
let voiceCatalogUrl: string;

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  voiceCatalogUrl = `http://127.0.0.1:${address.port}/api/voices`;
});

after(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
  await prisma.$disconnect();
});

test("voice catalog returns the seeded Kokoro provider voices", async () => {
  const response = await fetch(voiceCatalogUrl);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.count, 4);
  assert.deepEqual(
    result.data.map((voice: { voiceKey: string }) => voice.voiceKey),
    ["bf_emma", "am_adam", "am_michael", "af_sarah"],
  );
  assert.ok(result.data.every((voice: { provider: string }) => voice.provider === "kokoro"));

  await assert.rejects(
    prisma.voice.create({
      data: {
        name: "Duplicate Michael",
        provider: "kokoro",
        voiceKey: "am_michael",
        language: "en-US",
      },
    }),
    (error: unknown) =>
      error !== null && typeof error === "object" && "code" in error && error.code === "P2002",
  );
});
