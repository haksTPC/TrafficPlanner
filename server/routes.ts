import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { insertClientSchema, insertJobSchema } from "@shared/schema";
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
