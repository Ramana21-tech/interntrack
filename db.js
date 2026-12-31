import { MongoClient } from "mongodb";
import bcrypt from "bcryptjs";

let ready;

async function connect() {
  const client = new MongoClient(process.env.MONGODB_URI);
  await client.connect();
  const db = client.db("interntrack");
  const users = db.collection("users");
  await users.createIndex({ email: 1 }, { unique: true });

  // Create the first admin from environment variables, once
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    await users.updateOne(
      { email: ADMIN_EMAIL.trim().toLowerCase() },
      {
        $setOnInsert: {
          name: "Admin",
          role: "admin",
          department: "Management",
          passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10),
        },
      },
      { upsert: true }
    );
  }
  return db;
}

export function getDb() {
  // Reuse the connection; retry on the next request if it failed
  ready ??= connect().catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}
