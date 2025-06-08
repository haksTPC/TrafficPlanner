import { pgTable, text, serial, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  firstName: text("first_name").default(""),
  lastName: text("last_name").default(""),
  phone: text("phone").default(""),
  companyName: text("company_name").default(""),
  abn: text("abn").default(""),
  billingAddress: text("billing_address").default(""),
  twoFactorSecret: text("two_factor_secret"),
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  currentChallenge: text("current_challenge"),
  role: text("role").default("user"), // 'user' or 'admin'
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const authenticators = pgTable("authenticators", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  credentialID: text("credential_id").notNull().unique(),
  credentialPublicKey: text("credential_public_key").notNull(),
  counter: integer("counter").notNull(),
  credentialDeviceType: text("credential_device_type").notNull(),
  credentialBackedUp: boolean("credential_backed_up").notNull(),
  transports: text("transports").array(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  companyName: text("company_name").notNull(),
  abn: text("abn").notNull(),
  contactName: text("contact_name").notNull(),
  contactPosition: text("contact_position"),
  phoneNumber: text("phone_number"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  jobLocation: text("job_location").notNull(),
  urgency: text("urgency").notNull(),
  services: text("services").array().notNull(),
  jobDescription: text("job_description"),
  additionalDetails: text("additional_details"),
  attachments: text("attachments").array(),
  status: text("status").notNull().default("pending"),
  referenceNumber: text("reference_number"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
  fileUrl: text("file_url"), // URL to the completed plan file
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  jobId: integer("job_id").references(() => jobs.id),
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  type: text("type").notNull(), // 'status_change', 'comment', etc.
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  firstName: true,
  lastName: true,
  phone: true,
  companyName: true,
  abn: true,
  billingAddress: true,
  role: true,
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
});

export const insertJobSchema = createInsertSchema(jobs).omit({
  id: true,
  status: true,
  referenceNumber: true, 
  createdAt: true,
  updatedAt: true,
  fileUrl: true,
});

export const insertNotificationSchema = createInsertSchema(notifications).omit({
  id: true,
  isRead: true,
  createdAt: true,
});

// Form schemas with validation
export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = insertUserSchema.extend({
  email: z.string().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/, "Password must contain at least one letter and one number"),
  phone: z.string().min(6, "Please enter a valid phone number"),
});

export const jobFormSchema = z.object({
  companyName: z.string().min(1, "Company name is required"),
  abn: z.string().min(1, "ABN is required"),
  contactName: z.string().min(1, "Contact name is required"),
  contactPosition: z.string().optional(),
  jobLocation: z.string().min(1, "Job location is required"),
  urgency: z.string().min(1, "Urgency is required"),
  services: z.array(z.string()).min(1, "At least one service is required"),
  jobDescription: z.string().min(1, "Job description is required"),
  attachments: z.array(z.string()).optional(),
  terms: z.boolean().refine(val => val === true, {
    message: "You must agree to the terms and conditions"
  }),
});

// Type definitions
export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type InsertJob = z.infer<typeof insertJobSchema>;
export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type LoginData = z.infer<typeof loginSchema>;
export type RegisterData = z.infer<typeof registerSchema>;
export type JobFormData = z.infer<typeof jobFormSchema>;

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Job = typeof jobs.$inferSelect;
export type Authenticator = typeof authenticators.$inferSelect;
export type Notification = typeof notifications.$inferSelect;

// Notification type constants
export const NotificationTypes = {
  STATUS_CHANGE: 'status_change',
  NEW_COMMENT: 'comment',
  FILE_UPLOADED: 'file_uploaded',
  NEW_JOB: 'new_job'
};

// 2FA verification schema
export const verifyTotpSchema = z.object({
  token: z.string().length(6, "Token must be 6 digits").regex(/^\d+$/, "Token must contain only numbers"),
});

// User profile update schemas
export const updateUserProfileSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  phone: z.string().min(6, "Please enter a valid phone number"),
  companyName: z.string().min(1, "Company name is required"),
  abn: z.string().min(1, "ABN is required"),
  billingAddress: z.string().min(1, "Billing address is required"),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d]{8,}$/, "Password must contain at least one letter and one number"),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export type VerifyTotpData = z.infer<typeof verifyTotpSchema>;
export type UpdateUserProfileData = z.infer<typeof updateUserProfileSchema>;
export type ChangePasswordData = z.infer<typeof changePasswordSchema>;
