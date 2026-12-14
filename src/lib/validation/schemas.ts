import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: "Enter a valid email address" }));

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters")
  .max(24, "At most 24 characters")
  .regex(/^[a-z0-9_-]+$/, "Lowercase letters, numbers, dashes and underscores only");

export const passwordSchema = z
  .string()
  .min(10, "At least 10 characters")
  .max(200, "Too long")
  .regex(/[a-zA-Z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

export const registerSchema = z
  .object({
    token: z.string().min(16),
    username: usernameSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(16),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

// ---------------------------------------------------------------- content

const handle = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@+/, ""))
  .pipe(z.string().regex(/^[A-Za-z0-9._-]{2,64}$/, "Not a valid handle"));

const hashtag = z
  .string()
  .trim()
  .transform((v) => v.replace(/^#+/, "").toLowerCase())
  .pipe(z.string().regex(/^[a-z0-9_]{2,40}$/, "Not a valid hashtag"));

/** Accepts "a, b, #c" or newline-separated input. */
const listOf = <T extends z.ZodType<string>>(item: T, max: number) =>
  z
    .string()
    .optional()
    .default("")
    .transform((v) =>
      v
        .split(/[,\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
    )
    .transform((arr) => {
      if (arr.length > max) throw new Error(`At most ${max} entries`);
      return Array.from(new Set(arr.map((value) => item.parse(value))));
    });

export const strategySchema = z.object({
  name: z.string().trim().min(3, "At least 3 characters").max(60, "At most 60 characters"),
  description: z.string().trim().max(280, "At most 280 characters").optional().default(""),
  instructions: z.string().trim().min(40, "Give the model real direction — at least 40 characters").max(4000),
  tone: z.enum(["PROFESSIONAL", "CASUAL", "PLAYFUL", "INSPIRATIONAL", "TECHNICAL", "PROVOCATIVE", "EDUCATING"]),
  categories: listOf(z.string().trim().min(2).max(32), 6),
  hashtags: listOf(hashtag, 5),
  mentions: listOf(handle, 5),
  channelId: z.string().min(1, "Choose a channel"),
  generationFrequency: z.enum(["MANUAL", "EVERY_6H", "DAILY", "WEEKLY"]),
  postsPerRun: z.coerce.number().int().min(1).max(3),
  isActive: z.coerce.boolean().optional().default(true),
});

export const postEditSchema = z.object({
  postId: z.string().min(1),
  content: z.string().trim().min(1, "Content cannot be empty").max(5000),
});

export const scheduleSchema = z.object({
  postId: z.string().min(1),
  scheduledAt: z.string().min(1, "Pick a date and time"),
});

export const generateSchema = z.object({
  strategyId: z.string().min(1, "Choose a strategy"),
  extraInstructions: z.string().trim().max(1000).optional().default(""),
});

export const settingsSchema = z.object({
  username: usernameSchema,
  timezone: z.string().min(1).max(64),
  emailOnPostReady: z.coerce.boolean().optional().default(false),
  emailOnPublish: z.coerce.boolean().optional().default(false),
  emailOnFailure: z.coerce.boolean().optional().default(true),
});

export const inviteSchema = z.object({
  email: emailSchema,
  note: z.string().trim().max(140).optional().default(""),
});

/**
 * A channel added without Google OAuth. The handle is the identity: "@name"
 * or a full youtube.com/@name URL both normalise to "name".
 */
export const manualChannelSchema = z.object({
  channelName: z.string().trim().min(2, "Enter the channel's name").max(120, "That name is too long"),
  handle: z
    .string()
    .trim()
    .transform((v) =>
      v
        .replace(/^(https?:\/\/)?(www\.|m\.)?youtube\.com\//i, "")
        .replace(/^@+/, "")
        .replace(/[?#/].*$/, "")
        .toLowerCase(),
    )
    .pipe(z.string().regex(/^[a-z0-9._-]{3,30}$/, "Use the channel handle, e.g. @yourchannel"))
    .refine(
      (h) => !["channel", "c", "user", "watch", "shorts", "playlist", "results"].includes(h),
      "Use the @handle, not a channel or video URL",
    ),
});

export type StrategyInput = z.infer<typeof strategySchema>;
