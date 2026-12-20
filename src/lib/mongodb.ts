import { Db, MongoClient } from "mongodb";

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var _mongoIndexesEnsured: boolean | undefined;
}

const DEFAULT_DB_NAME = "invoice_generator";

export function isMongoConfigured(): boolean {
  return Boolean(process.env.MONGODB_URI && process.env.MONGODB_URI.trim());
}

export async function getMongoDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is not set. Configure your MongoDB Atlas connection string in Vercel Project Settings or .env.local."
    );
  }

  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      globalThis._mongoClientPromise = undefined;
      throw err;
    });
  }

  const client = await globalThis._mongoClientPromise;
  const dbName = process.env.MONGODB_DB?.trim() || DEFAULT_DB_NAME;
  const db = client.db(dbName);

  if (!globalThis._mongoIndexesEnsured) {
    const invoices = db.collection("invoices");
    await Promise.all([
      invoices.createIndex({ clientIp: 1, createdAt: -1 }),
      invoices.createIndex({ createdAt: -1 }),
    ]);
    globalThis._mongoIndexesEnsured = true;
  }

  return db;
}
