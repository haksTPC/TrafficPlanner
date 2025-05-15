import { users, clients, jobs, authenticators, type User, type Client, type Job, type Authenticator, type InsertUser, type InsertClient, type InsertJob } from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";
import { nanoid } from "nanoid";

const MemoryStore = createMemoryStore(session);

// Interface for storage operations
export interface IStorage {
  // User operations
  getUser(id: number): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, userData: Partial<User>): Promise<User | undefined>;
  getAdminUsers(): Promise<User[]>;
  
  // Client operations
  getClient(id: number): Promise<Client | undefined>;
  getClientByUserId(userId: number): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, client: Partial<InsertClient>): Promise<Client | undefined>;
  
  // Job operations
  getJob(id: number): Promise<Job | undefined>;
  getJobsByUserId(userId: number): Promise<Job[]>;
  getAllJobs(): Promise<Job[]>;
  createJob(job: InsertJob): Promise<Job>;
  updateJob(id: number, job: Partial<Job>): Promise<Job | undefined>;
  
  // WebAuthn operations
  getAuthenticatorsByUserId(userId: number): Promise<Authenticator[]>;
  getAuthenticatorByCredentialId(credentialId: string): Promise<Authenticator | undefined>;
  createAuthenticator(authenticator: Omit<Authenticator, 'id' | 'createdAt'>): Promise<Authenticator>;
  updateAuthenticator(id: number, authenticatorData: Partial<Authenticator>): Promise<Authenticator | undefined>;

  // Notification operations
  getNotificationsByUserId(userId: number): Promise<Notification[]>;
  getUnreadNotificationsByUserId(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationAsRead(id: number): Promise<Notification | undefined>;
  markAllNotificationsAsRead(userId: number): Promise<void>;

  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private clients: Map<number, Client>;
  private jobs: Map<number, Job>;
  private authenticators: Map<number, Authenticator>;
  private notifications: Map<number, Notification>;
  sessionStore: session.Store;
  currentUserId: number;
  currentClientId: number;
  currentJobId: number;
  currentAuthenticatorId: number;
  currentNotificationId: number;

  constructor() {
    this.users = new Map();
    this.clients = new Map();
    this.jobs = new Map();
    this.authenticators = new Map();
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
    this.currentUserId = 1;
    this.currentClientId = 1;
    this.currentJobId = 1;
    this.currentAuthenticatorId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.email === email,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { 
      ...insertUser, 
      id,
      twoFactorSecret: null,
      twoFactorEnabled: false,
      currentChallenge: null 
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getClient(id: number): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async getClientByUserId(userId: number): Promise<Client | undefined> {
    return Array.from(this.clients.values()).find(
      (client) => client.userId === userId,
    );
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const id = this.currentClientId++;
    const client: Client = { ...insertClient, id };
    this.clients.set(id, client);
    return client;
  }

  async updateClient(id: number, clientData: Partial<InsertClient>): Promise<Client | undefined> {
    const client = this.clients.get(id);
    if (!client) return undefined;
    
    const updatedClient = { ...client, ...clientData };
    this.clients.set(id, updatedClient);
    return updatedClient;
  }

  async getJob(id: number): Promise<Job | undefined> {
    return this.jobs.get(id);
  }

  async getJobsByUserId(userId: number): Promise<Job[]> {
    return Array.from(this.jobs.values()).filter(
      (job) => job.userId === userId,
    );
  }

  async createJob(insertJob: InsertJob): Promise<Job> {
    const id = this.currentJobId++;
    const referenceNumber = `TPC-${new Date().getFullYear()}-${nanoid(4).toUpperCase()}`;
    const job: Job = { 
      ...insertJob, 
      id, 
      status: "pending", 
      referenceNumber,
      createdAt: new Date()
    };
    this.jobs.set(id, job);
    return job;
  }

  async updateJob(id: number, jobData: Partial<InsertJob>): Promise<Job | undefined> {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    
    const updatedJob = { ...job, ...jobData };
    this.jobs.set(id, updatedJob);
    return updatedJob;
  }

  // WebAuthn authenticator methods
  async getAuthenticatorsByUserId(userId: number): Promise<Authenticator[]> {
    return Array.from(this.authenticators.values()).filter(
      (authenticator) => authenticator.userId === userId,
    );
  }

  async getAuthenticatorByCredentialId(credentialId: string): Promise<Authenticator | undefined> {
    return Array.from(this.authenticators.values()).find(
      (authenticator) => authenticator.credentialID === credentialId,
    );
  }

  async createAuthenticator(authenticator: Omit<Authenticator, 'id' | 'createdAt'>): Promise<Authenticator> {
    const id = this.currentAuthenticatorId++;
    const newAuthenticator: Authenticator = {
      ...authenticator,
      id,
      createdAt: new Date()
    };
    this.authenticators.set(id, newAuthenticator);
    return newAuthenticator;
  }

  async updateAuthenticator(id: number, authenticatorData: Partial<Authenticator>): Promise<Authenticator | undefined> {
    const authenticator = this.authenticators.get(id);
    if (!authenticator) return undefined;
    
    const updatedAuthenticator = { ...authenticator, ...authenticatorData };
    this.authenticators.set(id, updatedAuthenticator);
    return updatedAuthenticator;
  }
}

export const storage = new MemStorage();
