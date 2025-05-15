import { pgTable, text, serial, integer, boolean, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  phone: text("phone").notNull(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  companyName: text("company_name").notNull(),
  abn: text("abn").notNull(),
  contactName: text("contact_name").notNull(),
  contactPosition: text("contact_position"),
});

export const jobs = pgTable("jobs", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  clientId: integer("client_id").notNull().references(() => clients.id),
  jobLocation: text("job_location").notNull(),
  urgency: text("urgency").notNull(),
  services: text("services").array().notNull(),
  jobDescription: text("job_description").notNull(),
  attachments: text("attachments").array(),
  status: text("status").notNull().default("pending"),
  referenceNumber: text("reference_number"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).pick({
  email: true,
  password: true,
  phone: true,
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
});

export const insertJobSchema = createInsertSchema(jobs).omit({
  id: true,
  status: true,
  referenceNumber: true,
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
export type LoginData = z.infer<typeof loginSchema>;
export type RegisterData = z.infer<typeof registerSchema>;
export type JobFormData = z.infer<typeof jobFormSchema>;

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Job = typeof jobs.$inferSelect;
