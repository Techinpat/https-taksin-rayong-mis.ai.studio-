/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Lightweight Native Redis Client (RESP Protocol) for Rate Limiting & Distributed Caching
 * Graceful fallback to in-memory sliding window when Redis is offline or unconfigured.
 */

import net from 'net';
import { getEnvNumber, getEnvString } from '../utils/envHelper.ts';

export interface RedisStatus {
  connected: boolean;
  host: string;
  port: number;
  mode: 'REDIS_CONNECTED' | 'IN_MEMORY_FALLBACK';
  lastPingAt?: string;
}

class LightRedisClient {
  private client: net.Socket | null = null;
  private isConnected = false;
  private host: string;
  private port: number;
  private password?: string;
  private reconnectTimer?: NodeJS.Timeout;
  private isConnecting = false;

  constructor() {
    this.host = getEnvString('REDIS_HOST') || 'redis';
    this.port = getEnvNumber('REDIS_PORT', 6379, 1, 65535);
    this.password = getEnvString('REDIS_PASSWORD');
    this.connect();
  }

  public connect(): void {
    if (this.isConnecting || this.isConnected) return;
    this.isConnecting = true;

    try {
      const socket = net.createConnection({ host: this.host, port: this.port }, () => {
        this.isConnected = true;
        this.isConnecting = false;
        this.client = socket;

        if (this.password) {
          socket.write(`AUTH ${this.password}\r\n`);
        }
      });

      socket.on('data', () => {
        // Responses received
      });

      socket.on('error', () => {
        this.isConnected = false;
        this.isConnecting = false;
      });

      socket.on('close', () => {
        this.isConnected = false;
        this.isConnecting = false;
        this.scheduleReconnect();
      });

      socket.setTimeout(5000);
      socket.on('timeout', () => {
        socket.destroy();
      });
    } catch {
      this.isConnected = false;
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, 15000);
  }

  public getStatus(): RedisStatus {
    return {
      connected: this.isConnected,
      host: this.host,
      port: this.port,
      mode: this.isConnected ? 'REDIS_CONNECTED' : 'IN_MEMORY_FALLBACK',
      lastPingAt: this.isConnected ? new Date().toISOString() : undefined
    };
  }

  /**
   * Distributed Rate Limiting via Redis INCR + EXPIRE
   * Returns current count, or null if Redis is offline (falls back to local memory)
   */
  public async checkRateLimitRedis(key: string, windowSeconds = 60): Promise<number | null> {
    if (!this.isConnected || !this.client) return null;
    const client = this.client;

    return new Promise((resolve) => {
      let resolved = false;
      const onData = (data: Buffer) => {
        if (resolved) return;
        resolved = true;
        client.off('data', onData);
        const str = data.toString('utf8');
        const match = str.match(/:(\d+)/);
        if (match) {
          const count = parseInt(match[1], 10);
          if (count === 1) {
            client.write(`EXPIRE ${key} ${windowSeconds}\r\n`);
          }
          return resolve(count);
        }
        resolve(null);
      };

      const timer = setTimeout(() => {
        if (!resolved) {
          resolved = true;
          client.off('data', onData);
          resolve(null);
        }
      }, 500);

      client.on('data', onData);
      client.write(`INCR ${key}\r\n`);
    });
  }
}

export const redisManager = new LightRedisClient();
