import "dotenv/config";

const testDatabaseUrl = process.env["TEST_DATABASE_URL"];
if (testDatabaseUrl) {
  process.env["DATABASE_URL"] = testDatabaseUrl;
  process.env["DIRECT_URL"] = testDatabaseUrl;
}
