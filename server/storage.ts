import { users, clients, jobs, authenticators, notifications, type User, type Client, type Job, type Authenticator, type Notification, type InsertUser, type InsertClient, type InsertJob, type InsertNotification } from "@shared/schema";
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
  updateUserProfile(id: number, profileData: { email: string; phone: string }): Promise<User | undefined>;
  changeUserPassword(id: number, hashedPassword: string): Promise<User | undefined>;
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
    this.notifications = new Map();
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
    this.currentUserId = 1;
    this.currentClientId = 1;
    this.currentJobId = 1;
    this.currentAuthenticatorId = 1;
    this.currentNotificationId = 1;
    
    // Add seed data for demo
    this.seedData();
  }
  
  // Seed demo data
  private seedData() {
    // Create admin user
    const adminUser: User = {
      id: this.currentUserId++,
      email: "admin@trafficplans.com.au",
      password: "$2b$10$iUX7KDAIqDf81zUQT.7aGew02VQ9t4VjFVNQhE1NcmwD99qiKj3d2", // password is "password"
      firstName: "Admin",
      lastName: "User",
      phone: "+61 7 3333 4444",
      companyName: "The Traffic Plans Company",
      abn: "12 345 678 901",
      billingAddress: "123 Business St, Brisbane QLD 4000",
      role: "admin",
      twoFactorSecret: null,
      twoFactorEnabled: false,
      currentChallenge: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(adminUser.id, adminUser);
    
    // Create regular user
    const regularUser: User = {
      id: this.currentUserId++,
      email: "user@example.com",
      password: "$2b$10$iUX7KDAIqDf81zUQT.7aGew02VQ9t4VjFVNQhE1NcmwD99qiKj3d2", // password is "password"
      firstName: "John",
      lastName: "Contractor",
      phone: "+61 4 5555 6666",
      companyName: "ABC Construction Pty Ltd",
      abn: "98 765 432 109",
      billingAddress: "456 Contractor Ave, Sydney NSW 2000",
      role: "user",
      twoFactorSecret: null,
      twoFactorEnabled: false,
      currentChallenge: null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(regularUser.id, regularUser);
    
    // Create client for regular user
    const client: Client = {
      id: this.currentClientId++,
      userId: regularUser.id,
      companyName: "Example Construction",
      abn: "123456789",
      contactName: "John Smith",
      contactPosition: "Project Manager",
      phoneNumber: "0412345678",
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.clients.set(client.id, client);
    
    // Create some jobs
    const job1: Job = {
      id: this.currentJobId++,
      userId: regularUser.id,
      clientId: client.id,
      referenceNumber: "TPC-1001",
      jobLocation: "123 Main Street, Sydney NSW 2000",
      additionalDetails: "Need traffic management for road closure during construction",
      urgency: "high",
      services: ["TRAFFIC MANAGEMENT PLANS", "CONSTRUCTION MANAGEMENT PLANS"],
      status: "pending",
      fileUrl: null,
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
      updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
    };
    this.jobs.set(job1.id, job1);
    
    const job2: Job = {
      id: this.currentJobId++,
      userId: regularUser.id,
      clientId: client.id,
      referenceNumber: "TPC-1002",
      jobLocation: "456 Park Avenue, Melbourne VIC 3000",
      additionalDetails: "Swept path assessment needed for large vehicle access",
      urgency: "medium",
      services: ["SWEPT PATH ASSESSMENTS"],
      status: "in progress",
      fileUrl: null,
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
      updatedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)  // Updated 2 days ago
    };
    this.jobs.set(job2.id, job2);
    
    const job3: Job = {
      id: this.currentJobId++,
      userId: regularUser.id,
      clientId: client.id,
      referenceNumber: "TPC-1003",
      jobLocation: "789 Ocean Drive, Brisbane QLD 4000",
      additionalDetails: "Traffic impact assessment for new commercial development",
      urgency: "low",
      services: ["TRAFFIC IMPACT ASSESSMENTS"],
      status: "completed",
      fileUrl: "https://example.com/files/traffic-impact-report.pdf",
      createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      updatedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)   // Updated 1 day ago
    };
    this.jobs.set(job3.id, job3);
    
    // Create notifications
    const notification1: Notification = {
      id: this.currentNotificationId++,
      userId: regularUser.id,
      jobId: job2.id,
      message: "Your job #TPC-1002 status has been updated to in progress",
      type: "status_change",
      isRead: false,
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
    };
    this.notifications.set(notification1.id, notification1);
    
    const notification2: Notification = {
      id: this.currentNotificationId++,
      userId: regularUser.id,
      jobId: job3.id,
      message: "Your job #TPC-1003 status has been updated to completed",
      type: "status_change",
      isRead: true,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
    };
    this.notifications.set(notification2.id, notification2);
    
    const notification3: Notification = {
      id: this.currentNotificationId++,
      userId: regularUser.id,
      jobId: job3.id,
      message: "Your completed plan for job #TPC-1003 is now available for download",
      type: "file_uploaded",
      isRead: false,
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 1000 * 60 * 30) // 30 minutes after status change
    };
    this.notifications.set(notification3.id, notification3);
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
      firstName: insertUser.firstName ?? null,
      lastName: insertUser.lastName ?? null,
      phone: insertUser.phone ?? null,
      companyName: insertUser.companyName ?? null,
      abn: insertUser.abn ?? null,
      billingAddress: insertUser.billingAddress ?? null,
      twoFactorSecret: null,
      twoFactorEnabled: false,
      currentChallenge: null,
      role: insertUser.role || "user",
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }
  
  async getAdminUsers(): Promise<User[]> {
    return Array.from(this.users.values()).filter(
      (user) => user.role === "admin"
    );
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async updateUserProfile(id: number, profileData: { email: string; firstName: string; lastName: string; phone: string; companyName: string; abn: string; billingAddress: string }): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { 
      ...user, 
      email: profileData.email,
      firstName: profileData.firstName,
      lastName: profileData.lastName,
      phone: profileData.phone,
      companyName: profileData.companyName,
      abn: profileData.abn,
      billingAddress: profileData.billingAddress,
      updatedAt: new Date()
    };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async changeUserPassword(id: number, hashedPassword: string): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { 
      ...user, 
      password: hashedPassword,
      updatedAt: new Date()
    };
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
  
  async getAllJobs(): Promise<Job[]> {
    return Array.from(this.jobs.values());
  }

  async createJob(insertJob: InsertJob): Promise<Job> {
    const id = this.currentJobId++;
    const referenceNumber = `TPC-${new Date().getFullYear()}-${nanoid(4).toUpperCase()}`;
    const job: Job = { 
      ...insertJob, 
      id, 
      status: "pending", 
      referenceNumber,
      createdAt: new Date(),
      updatedAt: new Date(),
      fileUrl: null,
      attachments: insertJob.attachments || null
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

  // Notification methods
  async getNotificationsByUserId(userId: number): Promise<Notification[]> {
    return Array.from(this.notifications.values()).filter(
      (notification) => notification.userId === userId
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getUnreadNotificationsByUserId(userId: number): Promise<Notification[]> {
    return Array.from(this.notifications.values()).filter(
      (notification) => notification.userId === userId && !notification.isRead
    ).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async createNotification(notification: InsertNotification): Promise<Notification> {
    const id = this.currentNotificationId++;
    const newNotification: Notification = {
      ...notification,
      id,
      isRead: false,
      createdAt: new Date()
    };
    this.notifications.set(id, newNotification);
    return newNotification;
  }

  async markNotificationAsRead(id: number): Promise<Notification | undefined> {
    const notification = this.notifications.get(id);
    if (!notification) return undefined;
    
    const updatedNotification = { ...notification, isRead: true };
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }

  async markAllNotificationsAsRead(userId: number): Promise<void> {
    const userNotifications = await this.getNotificationsByUserId(userId);
    
    for (const notification of userNotifications) {
      if (!notification.isRead) {
        this.notifications.set(notification.id, {
          ...notification,
          isRead: true
        });
      }
    }
  }
}

export const storage = new MemStorage();
