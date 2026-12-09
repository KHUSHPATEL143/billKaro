import dns from "node:dns";
import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
};

global.mongooseCache = cached;

/**
 * Resolves a mongodb+srv:// URI using public DNS servers when the local OS
 * DNS resolver refuses SRV queries.
 */
async function resolveSrvUri(srvUri: string): Promise<string> {
  const parsed = new URL(srvUri);
  const resolver = new dns.promises.Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);

  const srvRecords = await resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`);
  if (!srvRecords.length) {
    throw new Error(`No SRV records found for ${parsed.hostname}`);
  }

  const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(",");
  const params = new URLSearchParams(parsed.searchParams);

  try {
    const txtRecords = await resolver.resolveTxt(parsed.hostname);
    for (const chunk of txtRecords) {
      const txtParams = new URLSearchParams(chunk.join(""));
      txtParams.forEach((v, k) => {
        if (!params.has(k)) params.set(k, v);
      });
    }
  } catch {
    // TXT record is optional
  }

  if (!params.has("ssl") && !params.has("tls")) {
    params.set("tls", "true");
  }

  const auth = parsed.username
    ? `${encodeURIComponent(decodeURIComponent(parsed.username))}:${encodeURIComponent(decodeURIComponent(parsed.password))}@`
    : "";

  return `mongodb://${auth}${hosts}${parsed.pathname}?${params.toString()}`;
}

/**
 * Connects to MongoDB using Mongoose with connection caching for Next.js
 * serverless and hot-reload environments.
 */
export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI environment variable is not defined. Add it to .env.local or Vercel environment settings."
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    cached.promise = (async () => {
      try {
        return await mongoose.connect(uri, { bufferCommands: false });
      } catch (err) {
        const msg = err instanceof Error ? err.message : "";
        if (uri.startsWith("mongodb+srv://") && msg.includes("querySrv")) {
          const standardUri = await resolveSrvUri(uri);
          return await mongoose.connect(standardUri, { bufferCommands: false });
        }
        throw err;
      }
    })();
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}
