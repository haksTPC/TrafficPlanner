import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { insertClientSchema, insertJobSchema, insertNotificationSchema, NotificationTypes, updateUserProfileSchema, changePasswordSchema } from "@shared/schema";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import { google } from "googleapis";

// Set up temporary file storage for uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // limit to 5MB
  },
});

// Middleware to check if user is an admin
function isAdmin(req: any, res: any, next: any) {
  if (!req.isAuthenticated()) {
    return res.status(401).send("Not authenticated");
  }
  
  if (req.user.role !== "admin") {
    return res.status(403).send("Not authorized");
  }
  
  next();
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Sets up /api/register, /api/login, /api/logout, /api/user
  setupAuth(app);

  // Get current user's client profile
  app.get("/api/client", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const client = await storage.getClientByUserId(req.user.id);
      return res.json(client || null);
    } catch (error) {
      console.error("Error fetching client:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Create or update client profile
  app.post("/api/client", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const parsed = insertClientSchema.safeParse({
        ...req.body,
        userId: req.user.id
      });
      
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid client data", errors: parsed.error.format() });
      }
      
      const existingClient = await storage.getClientByUserId(req.user.id);
      
      let client;
      if (existingClient) {
        client = await storage.updateClient(existingClient.id, parsed.data);
      } else {
        client = await storage.createClient(parsed.data);
      }
      
      return res.status(201).json(client);
    } catch (error) {
      console.error("Error creating/updating client:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get user's jobs
  app.get("/api/jobs", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const jobs = await storage.getJobsByUserId(req.user.id);
      return res.json(jobs);
    } catch (error) {
      console.error("Error fetching jobs:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Create a new job
  app.post("/api/jobs", upload.array('attachments', 5), async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      // Get client or create if it doesn't exist
      let client = await storage.getClientByUserId(req.user.id);
      
      if (!client) {
        const clientData = {
          userId: req.user.id,
          companyName: req.body.companyName,
          abn: req.body.abn,
          contactName: req.body.contactName,
          contactPosition: req.body.contactPosition || null
        };
        
        client = await storage.createClient(clientData);
      }
      
      // Prepare job data
      const services = Array.isArray(req.body.services) ? req.body.services : [req.body.services];
      const attachments = (req.files as Express.Multer.File[])?.map(file => file.originalname) || [];
      
      const jobData = {
        userId: req.user.id,
        clientId: client.id,
        jobLocation: req.body.jobLocation,
        urgency: req.body.urgency,
        services: services,
        jobDescription: req.body.jobDescription,
        attachments
      };
      
      const parsed = insertJobSchema.safeParse(jobData);
      
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid job data", errors: parsed.error.format() });
      }
      
      const job = await storage.createJob(parsed.data);
      
      // Attempt to send data to Google Sheets if API key is available
      try {
        await appendToGoogleSheet(job, client, req.user);
      } catch (error) {
        console.error("Error writing to Google Sheets:", error);
        // Continue the process even if Google Sheets fails
      }
      
      return res.status(201).json(job);
    } catch (error) {
      console.error("Error creating job:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Admin routes
  // Get all jobs (admin only)
  app.get("/api/admin/jobs", isAdmin, async (req, res) => {
    try {
      const jobs = await storage.getAllJobs();
      return res.json(jobs);
    } catch (error) {
      console.error("Error fetching all jobs:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get specific job (admin or job owner)
  app.get("/api/jobs/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const jobId = parseInt(req.params.id);
      if (isNaN(jobId)) {
        return res.status(400).json({ message: "Invalid job ID" });
      }
      
      const job = await storage.getJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      // Only allow access to the user's own jobs or admin
      if (job.userId !== req.user.id && req.user.role !== "admin") {
        return res.status(403).json({ message: "Not authorized to view this job" });
      }
      
      return res.json(job);
    } catch (error) {
      console.error("Error fetching job:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Update job status (admin only)
  app.patch("/api/admin/jobs/:id", isAdmin, async (req, res) => {
    try {
      const jobId = parseInt(req.params.id);
      if (isNaN(jobId)) {
        return res.status(400).json({ message: "Invalid job ID" });
      }
      
      const job = await storage.getJob(jobId);
      
      if (!job) {
        return res.status(404).json({ message: "Job not found" });
      }
      
      const { status, fileUrl } = req.body;
      const updateData: Partial<any> = {};
      
      if (status) updateData.status = status;
      if (fileUrl) updateData.fileUrl = fileUrl;
      
      updateData.updatedAt = new Date();
      
      const updatedJob = await storage.updateJob(jobId, updateData);
      
      // Create notification for the job owner
      if (status && status !== job.status) {
        await storage.createNotification({
          userId: job.userId,
          jobId: job.id,
          message: `Your job #${job.referenceNumber} status has been updated to ${status}`,
          type: NotificationTypes.STATUS_CHANGE
        });
      }
      
      if (fileUrl && !job.fileUrl) {
        await storage.createNotification({
          userId: job.userId,
          jobId: job.id,
          message: `Your completed plan for job #${job.referenceNumber} is now available for download`,
          type: NotificationTypes.FILE_UPLOADED
        });
      }
      
      return res.json(updatedJob);
    } catch (error) {
      console.error("Error updating job:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // User profile management routes
  // Update user profile (email and phone)
  app.put("/api/user/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const result = updateUserProfileSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: result.error.errors[0].message });
      }
      
      const { email, firstName, lastName, phone, companyName, abn, billingAddress } = result.data;
      
      // Check if email is already taken by another user
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser && existingUser.id !== req.user.id) {
        return res.status(400).json({ message: "Email is already in use" });
      }
      
      const updatedUser = await storage.updateUserProfile(req.user.id, { 
        email, 
        firstName, 
        lastName, 
        phone, 
        companyName, 
        abn, 
        billingAddress 
      });
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      return res.json({ 
        id: updatedUser.id,
        email: updatedUser.email,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        phone: updatedUser.phone,
        companyName: updatedUser.companyName,
        abn: updatedUser.abn,
        billingAddress: updatedUser.billingAddress,
        role: updatedUser.role
      });
    } catch (error) {
      console.error("Error updating user profile:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Change user password
  app.put("/api/user/password", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const result = changePasswordSchema.safeParse(req.body);
      if (!result.success) {
        return res.status(400).json({ message: result.error.errors[0].message });
      }
      
      const { currentPassword, newPassword } = result.data;
      
      // Verify current password
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }
      
      // Hash new password
      const hashedNewPassword = await bcrypt.hash(newPassword, 10);
      
      const updatedUser = await storage.changeUserPassword(req.user.id, hashedNewPassword);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      return res.json({ message: "Password changed successfully" });
    } catch (error) {
      console.error("Error changing password:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Notification routes
  // Get user's notifications
  app.get("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const notifications = await storage.getNotificationsByUserId(req.user.id);
      return res.json(notifications);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Get unread notifications count
  app.get("/api/notifications/unread", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const notifications = await storage.getUnreadNotificationsByUserId(req.user.id);
      return res.json({ count: notifications.length });
    } catch (error) {
      console.error("Error fetching unread notifications:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Mark notification as read
  app.patch("/api/notifications/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      const notificationId = parseInt(req.params.id);
      if (isNaN(notificationId)) {
        return res.status(400).json({ message: "Invalid notification ID" });
      }
      
      const notification = await storage.markNotificationAsRead(notificationId);
      
      if (!notification) {
        return res.status(404).json({ message: "Notification not found" });
      }
      
      return res.json(notification);
    } catch (error) {
      console.error("Error marking notification as read:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  // Mark all notifications as read
  app.post("/api/notifications/mark-all-read", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send("Not authenticated");
    
    try {
      await storage.markAllNotificationsAsRead(req.user.id);
      return res.json({ success: true });
    } catch (error) {
      console.error("Error marking all notifications as read:", error);
      return res.status(500).json({ message: "Internal server error" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// Function to send data to Google Sheets
async function appendToGoogleSheet(job: any, client: any, user: any) {
  const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
  const API_KEY = process.env.GOOGLE_SHEETS_API_KEY;
  const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
  
  if (!API_KEY || !SPREADSHEET_ID) {
    console.log("Google Sheets API key or Sheet ID not found");
    return;
  }
  
  try {
    const sheets = google.sheets({ version: 'v4', auth: API_KEY });
    
    // Format the job data for the sheet
    const values = [
      [
        job.referenceNumber, 
        new Date().toISOString(),
        user.email,
        user.phone,
        client.companyName,
        client.abn,
        client.contactName,
        client.contactPosition || 'N/A',
        job.jobLocation,
        job.urgency,
        job.services.join(', '),
        job.jobDescription,
        job.attachments.join(', '),
        job.status
      ]
    ];
    
    const resource = {
      values,
    };
    
    // Append data to the spreadsheet
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: 'Sheet1!A:N',
      valueInputOption: 'RAW',
      resource,
    });
    
    console.log("Data successfully written to Google Sheets");
  } catch (error) {
    console.error("Error appending to Google Sheets:", error);
    throw error;
  }
}
