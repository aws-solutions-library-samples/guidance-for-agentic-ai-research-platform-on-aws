import { Redis } from "ioredis";
import { createResumableStreamContextFactory } from "./runtime";
import { Publisher, Subscriber } from "./types";

/**
 * Creates a Subscriber adapter for a Redis client.
 * @param client - The Redis client to adapt
 * @returns A Subscriber interface compatible with the resumable stream
 */
export function createSubscriberAdapter(client: Redis): Subscriber {
  const adapter: Subscriber = {
    connect: () => {
      // ioredis Redis instances are connected by default. Nothing to do.
      return Promise.resolve();
    },
    subscribe: async function (
      channel: string,
      callback: (message: string) => void
    ) {
      client.on("message", (innerChannel, message) => {
        if (channel === innerChannel) {
          callback(message);
        }
      });
      await client.subscribe(channel);
    },
    unsubscribe: (channel: string) => client.unsubscribe(channel),
  };
  return adapter;
}

/**
 * Creates a Publisher adapter for a Redis client.
 * @param client - The Redis client to adapt
 * @returns A Publisher interface compatible with the resumable stream
 */
export function createPublisherAdapter(client: Redis): Publisher {
  const adapter: Publisher = {
    connect: () => {
      // ioredis Redis instances are connected by default. Nothing to do.
      return Promise.resolve();
    },
    publish: (channel: string, message: string | Buffer) =>
      client.publish(channel, message),
    set: (key: string, value: string | Buffer, options?: { EX?: number }) => {
      if (options?.EX) {
        return client.set(key, value, "EX", options.EX);
      }
      return client.set(key, value);
    },
    get: (key: string) => client.get(key),
    incr: (key: string) => client.incr(key),
  };
  return adapter;
}

export function getRedisUrl() {
  const redisUrl = process.env.REDIS_URL;

  return redisUrl;
}

export function createRedisClient(): Redis {
  // Production uses ElastiCache Serverless (Cluster mode with TLS)
  if (process.env.NODE_ENV === "production") {
    const client = new Redis.Cluster(
      [
        {
          host: process.env.REDIS_URL,
          port: 6379,
        },
      ],
      {
        dnsLookup: (address, callback) => callback(null, address),
        redisOptions: {
          tls: {},
        },
      }
    );
    return client as unknown as Redis;
  }

  // Development/local uses standalone Redis
  const redisUrl = getRedisUrl();
  return new Redis(redisUrl || "");
}

export const createResumableStreamContext = createResumableStreamContextFactory(
  {
    publisher: () => createPublisherAdapter(createRedisClient()),
    subscriber: () => createSubscriberAdapter(createRedisClient()),
  }
);
