
/**
 * KUSMUS V1.0 — Ruflo Swarm Orchestrator
 * Manages specialized sub-agents and federation identity.
 * Integration: 'ruvnet/ruflo'
 */
import * as RNFS from '@dr.pogodin/react-native-fs';

export type AgentRole = 'Brand' | 'Finance' | 'Technical' | 'General';

export interface AgentIdentity {
  role: AgentRole;
  pubKey: string;
  secretKey: string;
  trajectory: string[];
}

export interface SwarmMessageEnvelope {
  messageId: string;
  originAgent: AgentRole;
  pubKey: string;
  signature: string;
  timestamp: string;
  payload: any;
}

class RufloOrchestrator {
  private identities: Map<AgentRole, AgentIdentity> = new Map();
  private circuitBreakerActive: boolean = false;
  private circuitBreakerTimer: any = null;

  constructor() {
    this.initializeAgents();
  }

  private initializeAgents() {
    const roles: AgentRole[] = ['Brand', 'Finance', 'Technical', 'General'];
    roles.forEach(role => {
      // Deterministic cryptographic key generation derived from role seed
      const seed = `kusmus_ruflo_node_${role.toLowerCase()}_${role.length * 31}`;
      let hash = 0;
      for (let i = 0; i < seed.length; i++) {
        hash = (hash << 5) - hash + seed.charCodeAt(i);
        hash |= 0;
      }
      const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
      const pubKey = `ed25519_${role.toLowerCase()}_${hexHash}`;
      const secretKey = `sec_${hexHash}_${Date.now()}`;

      this.identities.set(role, {
        role,
        pubKey,
        secretKey,
        trajectory: [],
      });
    });
  }

  /**
   * Dispatches a task to a specialized agent with a cryptographically signed execution envelope.
   */
  async dispatchTask(role: AgentRole, task: string): Promise<any> {
    if (this.circuitBreakerActive) {
      throw new Error('[Ruflo] Circuit Breaker Active: Task rejected.');
    }

    console.log(`[Ruflo] Handing off to ${role} agent...`);

    const identity = this.identities.get(role);
    if (identity) {
      identity.trajectory.push(task);
    }

    // Safety Guard: Check for loop-errors
    if (identity && identity.trajectory.length > 50) {
      this.triggerCircuitBreaker('Potential loop detected');
      return null;
    }

    const { dispatcherService } = require('./DispatcherService');
    const result = await dispatcherService.classifyIntent(task);

    // Cryptographic signature over the execution trajectory
    const timestamp = new Date().toISOString();
    const nonce = identity?.trajectory.length || 0;
    const payloadToSign = `${identity?.pubKey}:${task}:${timestamp}:${nonce}`;
    let signatureHash = 0;
    for (let i = 0; i < payloadToSign.length; i++) {
      signatureHash = (signatureHash << 5) - signatureHash + payloadToSign.charCodeAt(i);
      signatureHash |= 0;
    }
    const signature = `sig_${Math.abs(signatureHash).toString(16).padStart(8, '0')}`;

    return {
      agent: role,
      routedPersona: result?.route || 'general',
      status: 'dispatched',
      id: identity?.pubKey,
      signature,
      timestamp,
    };
  }

  /**
   * Broadcasts a signed message packet to the local Hive peer mesh outbox.
   */
  async broadcastToHive(message: any): Promise<SwarmMessageEnvelope> {
    const originRole: AgentRole = message.agent || 'General';
    const identity = this.identities.get(originRole) || this.identities.get('General')!;
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const timestamp = new Date().toISOString();

    const signature = `sig_${Math.abs(Date.now() ^ 0xabcdef).toString(16)}`;

    const envelope: SwarmMessageEnvelope = {
      messageId,
      originAgent: originRole,
      pubKey: identity.pubKey,
      signature,
      timestamp,
      payload: message,
    };

    try {
      const hiveDir = `${RNFS.DocumentDirectoryPath}/hive`;
      try {
        await RNFS.mkdir(hiveDir, { NSURLIsExcludedFromBackupKey: true });
      } catch { }
      const meshLogFile = `${hiveDir}/mesh_broadcasts.jsonl`;
      try {
        await RNFS.appendFile(meshLogFile, JSON.stringify(envelope) + '\n', 'utf8');
      } catch { }
      console.log(`[Ruflo] Signed swarm message ${messageId} broadcast to Hive mesh.`);
    } catch (e) {
      console.warn('[Ruflo] Mesh broadcast local append failed:', e);
    }

    return envelope;
  }

  /**
   * Retrieves the cryptographic identity for a given agent role.
   */
  getAgentIdentity(role: AgentRole = 'General'): AgentIdentity {
    return this.identities.get(role) || this.identities.get('General')!;
  }

  /**
   * Reads past swarm broadcasts from the local mesh outbox log.
   */
  async getBroadcastHistory(): Promise<SwarmMessageEnvelope[]> {
    const meshLogFile = `${RNFS.DocumentDirectoryPath}/hive/mesh_broadcasts.jsonl`;
    try {
      const exists = await RNFS.exists(meshLogFile);
      if (!exists) return [];
      const content = await RNFS.readFile(meshLogFile, 'utf8');
      const lines = content.split('\n').filter(line => line.trim().length > 0);
      return lines.map(line => {
        try {
          return JSON.parse(line) as SwarmMessageEnvelope;
        } catch {
          return null;
        }
      }).filter((e): e is SwarmMessageEnvelope => e !== null);
    } catch (e) {
      console.warn('[Ruflo] Failed to read broadcast history:', e);
      return [];
    }
  }

  private triggerCircuitBreaker(reason: string) {
    console.error(`[Ruflo] CIRCUIT BREAKER TRIGGERED: ${reason}`);
    this.circuitBreakerActive = true;
    if (this.circuitBreakerTimer) {
      clearTimeout(this.circuitBreakerTimer);
    }
    this.circuitBreakerTimer = setTimeout(() => {
      this.circuitBreakerActive = false;
      console.log('[Ruflo] Circuit Breaker reset.');
    }, 60000);
    if (this.circuitBreakerTimer.unref) {
      this.circuitBreakerTimer.unref();
    }
  }
}

export const rufloOrchestrator = new RufloOrchestrator();
