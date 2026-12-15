import { describe, expect, it } from "vitest";
import { channelCanPublish, hasCommunityPostsWriteScope } from "@/services/channels";

describe("channel API publishing access", () => {
  it("does not mistake YouTube read-only access for the write scope", () => {
    expect(
      channelCanPublish({
        status: "CONNECTED",
        scope: "openid email https://www.googleapis.com/auth/youtube.readonly",
      }),
    ).toBe(false);
  });

  it("requires the exact community-post write scope", () => {
    expect(hasCommunityPostsWriteScope("openid email https://www.googleapis.com/auth/youtube.force-ssl")).toBe(
      true,
    );
    expect(hasCommunityPostsWriteScope("openid email https://www.googleapis.com/auth/youtube.force-ssl-extra")).toBe(
      false,
    );
  });
});
