import "dotenv/config";
import { randomBytes } from "node:crypto";
import { stdin, stdout } from "node:process";
import { createInterface } from "node:readline/promises";
import bcrypt from "bcryptjs";
import { Client } from "pg";

function askSecret(question) {
  if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal so the password can be entered privately.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();

    const finish = (error) => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };

    const onData = (chunk) => {
      for (const char of chunk.toString()) {
        if (char === "\u0003") {
          finish(new Error("Cancelled."));
          return;
        }
        if (char === "\r" || char === "\n") {
          finish();
          return;
        }
        if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
        } else if (char >= " ") {
          value += char;
        }
      }
    };

    stdin.on("data", onData);
  });
}

async function main() {
  const connectionString = process.env["DIRECT_URL"] || process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("Set DIRECT_URL or DATABASE_URL in .env first.");

  const rl = createInterface({ input: stdin, output: stdout });
  let email;
  let username;
  try {
    email = (await rl.question("Admin email: ")).trim().toLowerCase();
    username = (await rl.question("Username (3-24 lowercase letters, numbers, _ or -): ")).trim().toLowerCase();
  } finally {
    rl.close();
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (!/^[a-z0-9_-]{3,24}$/.test(username)) throw new Error("Username does not meet the required format.");

  const password = await askSecret("Password (10+ characters, with a letter and a number): ");
  const confirmation = await askSecret("Confirm password: ");
  if (password !== confirmation) throw new Error("Passwords do not match.");
  if (password.length < 10 || password.length > 200 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("Password must be 10-200 characters and include at least one letter and one number.");
  }

  const target = new URL(connectionString);
  const database = `${target.hostname}${target.pathname}`;
  const confirmRl = createInterface({ input: stdin, output: stdout });
  let confirmationWord;
  try {
    confirmationWord = await confirmRl.question(`This will create the first admin in ${database}. Type BOOTSTRAP to continue: `);
  } finally {
    confirmRl.close();
  }
  if (confirmationWord !== "BOOTSTRAP") throw new Error("Bootstrap cancelled.");

  const client = new Client({ connectionString });
  await client.connect();
  let inTransaction = false;
  try {
    await client.query("BEGIN");
    inTransaction = true;
    await client.query("SELECT pg_advisory_xact_lock(5829347291)");

    const { rows } = await client.query('SELECT COUNT(*)::int AS count FROM "User"');
    if (rows[0].count !== 0) {
      throw new Error("Bootstrap is only allowed when the User table is empty. Ask an existing admin for an invitation.");
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const id = `c${randomBytes(12).toString("hex")}`;
    await client.query(
      `INSERT INTO "User" ("id", "username", "email", "emailVerified", "passwordHash", "role", "status", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, NOW(), $4, 'ADMIN', 'ACTIVE', NOW(), NOW())`,
      [id, username, email, passwordHash],
    );
    await client.query("COMMIT");
    inTransaction = false;
    console.log(`Created verified admin account "${username}" (${email}). Sign in at /login.`);
  } catch (error) {
    if (inTransaction) await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Admin bootstrap failed.");
  process.exitCode = 1;
});
