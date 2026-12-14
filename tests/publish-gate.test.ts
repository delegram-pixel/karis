import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { hashContent } from "@/lib/crypto";
import { AppError } from "@/lib/errors";
import {
  channelCanPublish,
  createManualChannel,
  listChannels,
} from "@/services/channels";
import { approvePost, confirmManualPublish } from "@/services/review";
import { publishPost } from "@/services/publishing";

const suffix = randomUUID().slice(0, 8);
const created: string[] = [];
const describeDb = describe.skipIf(!process.env["TEST_DATABASE_URL"]);

async function makeUser(label: string) {
  const user = await db.user.create({
    data: {
      email: `${label}-${suffix}@test.local`,
      username: `${label}_${suffix}`.slice(0, 24),
      passwordHash: "not-a-real-hash",
      emailVerified: new Date(),
      // keep the suite quiet: no outbound mail attempts
      emailOnPostReady: false,
      emailOnPublish: false,
      emailOnFailure: false,
    },
    select: { id: true },
  });
  created.push(user.id);
  return user.id;
}

async function makeApprovedPost(userId: string, channelId: string, content: string) {
  const contentHash = hashContent(content);
  return db.post.create({
    data: {
      userId,
      channelId,
      channelLabel: "@testchannel",
      content,
      contentHash,
      status: "APPROVED",
      approvedAt: new Date(),
      approvedByUserId: userId,
      approvedContentHash: contentHash,
    },
    select: { id: true },
  });
}

afterAll(async () => {
  if (!process.env["TEST_DATABASE_URL"] || created.length === 0) return;
  await db.user.deleteMany({ where: { id: { in: created } } });
  await db.$disconnect();
});

describeDb("manual channels", () => {
  it("creates a usable channel with no API publishing ability", async () => {
    const userId = await makeUser("man");
    const channel = await createManualChannel(userId, {
      channelName: "Launch Notes",
      handle: `launchnotes-${suffix}`,
    });

    expect(channel.status).toBe("MANUAL");
    expect(channel.channelHandle).toBe(`@launchnotes-${suffix}`);
    expect(channel.tokenExpiresAt).toBeNull();
    expect(channelCanPublish(channel)).toBe(false);

    const listed = await listChannels(userId);
    expect(listed.map((c) => c.id)).toContain(channel.id);
    expect(listed[0]?.youtubeChannelId).not.toMatch(/^UC/);
  });

  it("refuses a duplicate handle for the same account", async () => {
    const userId = await makeUser("dup");
    await createManualChannel(userId, { channelName: "First", handle: `dupchannel-${suffix}` });

    await expect(
      createManualChannel(userId, { channelName: "Second", handle: `dupchannel-${suffix}` }),
    ).rejects.toMatchObject({ code: "CHANNEL_EXISTS" });
  });

  it("refuses to hand the same channel to a second account", async () => {
    const owner = await makeUser("owner");
    const thief = await makeUser("thief");
    await createManualChannel(owner, { channelName: "Owned", handle: `ownedchannel-${suffix}` });

    await expect(
      createManualChannel(thief, { channelName: "Owned", handle: `ownedchannel-${suffix}` }),
    ).rejects.toMatchObject({ code: "CHANNEL_TAKEN" });
  });
});

describeDb("publish gate", () => {
  it("never calls the API for a manual channel, and does not consume a claim", async () => {
    const userId = await makeUser("gate");
    const channel = await createManualChannel(userId, { channelName: "Gate", handle: `gatechannel-${suffix}` });
    const content = "A post that must never be sent to the API for a manual channel.";
    const post = await makeApprovedPost(userId, channel.id, content);

    const result = await publishPost(post.id);

    expect(result.status).toBe("MANUAL_REQUIRED");
    const after = await db.post.findUniqueOrThrow({
      where: { id: post.id },
      select: {
        status: true,
        publishAttemptCount: true,
        publishClaimId: true,
        publishingAttempts: { select: { id: true } },
      },
    });
    expect(after.status).toBe("APPROVED");
    expect(after.publishAttemptCount).toBe(0);
    expect(after.publishClaimId).toBeNull();
    expect(after.publishingAttempts).toHaveLength(0);
  });

  it("fails a post whose approval no longer matches the content hash", async () => {
    const userId = await makeUser("hash");
    const content = "The text that was approved before someone edited the row directly.";
    const changed = "Different text that was never approved.";
    const post = await db.post.create({
      data: {
        userId,
        channelLabel: "@testchannel",
        content: changed,
        contentHash: hashContent(changed),
        status: "APPROVED",
        approvedAt: new Date(),
        approvedByUserId: userId,
        approvedContentHash: hashContent(content),
      },
      select: { id: true },
    });

    const result = await publishPost(post.id);
    expect(result.status).toBe("FAILED");

    const after = await db.post.findUniqueOrThrow({
      where: { id: post.id },
      select: { status: true, failureKind: true },
    });
    expect(after.status).toBe("FAILED");
    expect(after.failureKind).toBe("PERMANENT");
  });

  it("requires explicit approval before a manual confirmation", async () => {
    const userId = await makeUser("manual");
    const channel = await createManualChannel(userId, { channelName: "Manual", handle: `manualconfirm-${suffix}` });
    const content = "Draft that has not been approved yet.";
    const post = await db.post.create({
      data: {
        userId,
        channelId: channel.id,
        channelLabel: channel.channelHandle ?? "manual",
        content,
        contentHash: hashContent(content),
      },
      select: { id: true },
    });

    await expect(confirmManualPublish(userId, post.id)).rejects.toBeInstanceOf(AppError);

    await approvePost(userId, post.id);
    await confirmManualPublish(userId, post.id);

    const after = await db.post.findUniqueOrThrow({
      where: { id: post.id },
      select: {
        status: true,
        publishingMethod: true,
        publishedAt: true,
        publishingAttempts: { select: { method: true, status: true } },
      },
    });
    expect(after.status).toBe("PUBLISHED");
    expect(after.publishingMethod).toBe("MANUAL");
    expect(after.publishedAt).not.toBeNull();
    expect(after.publishingAttempts[0]).toMatchObject({ method: "MANUAL", status: "SUCCEEDED" });
  });
});
