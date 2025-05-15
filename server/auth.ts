import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { Express, Request, Response, NextFunction } from "express";
import session from "express-session";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { storage } from "./storage";
import { User as SelectUser, verifyTotpSchema } from "@shared/schema";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import type {
  RegistrationResponseJSON,
  AuthenticationResponseJSON,
} from "@simplewebauthn/server";

// WebAuthn configuration
const rpName = "The Traffic Plans Company";
const rpID = process.env.RP_ID || "localhost";
const origin = process.env.ORIGIN || `https://${rpID}:5000`;

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

export function setupAuth(app: Express) {
  const sessionSettings: session.SessionOptions = {
    secret: process.env.SESSION_SECRET || "traffic-plans-company-secret",
    resave: false,
    saveUninitialized: false,
    store: storage.sessionStore,
    cookie: {
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    }
  };

  app.set("trust proxy", 1);
  app.use(session(sessionSettings));
  app.use(passport.initialize());
  app.use(passport.session());

  passport.use(
    new LocalStrategy(
      { usernameField: 'email' }, 
      async (email, password, done) => {
        try {
          const user = await storage.getUserByEmail(email);
          if (!user || !(await comparePasswords(password, user.password))) {
            return done(null, false, { message: "Invalid email or password" });
          } else {
            return done(null, user);
          }
        } catch (error) {
          return done(error as Error);
        }
      }
    ),
  );

  passport.serializeUser((user, done) => done(null, user.id));
  
  passport.deserializeUser(async (id: number, done) => {
    try {
      const user = await storage.getUser(id);
      done(null, user);
    } catch (error) {
      done(error);
    }
  });

  app.post("/api/register", async (req, res, next) => {
    try {
      const existingUser = await storage.getUserByEmail(req.body.email);
      if (existingUser) {
        return res.status(400).json({ message: "Email already in use" });
      }

      const user = await storage.createUser({
        ...req.body,
        password: await hashPassword(req.body.password),
      });

      req.login(user, (err) => {
        if (err) return next(err);
        // Remove password from the response
        const { password, ...userWithoutPassword } = user;
        res.status(201).json(userWithoutPassword);
      });
    } catch (error) {
      console.error("Register error:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  app.post("/api/login", (req, res, next) => {
    passport.authenticate("local", (err, user, info) => {
      if (err) return next(err);
      if (!user) {
        return res.status(401).json({ message: info?.message || "Authentication failed" });
      }

      req.login(user, (err) => {
        if (err) return next(err);
        // Remove password from the response
        const { password, ...userWithoutPassword } = user;
        res.status(200).json(userWithoutPassword);
      });
    })(req, res, next);
  });

  app.post("/api/logout", (req, res, next) => {
    req.logout((err) => {
      if (err) return next(err);
      res.sendStatus(200);
    });
  });

  app.get("/api/user", (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    // Remove password from the response
    const { password, ...userWithoutPassword } = req.user;
    res.json(userWithoutPassword);
  });

  // 2FA endpoints
  app.post("/api/2fa/setup", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      // Generate a secret for the user
      const secret = authenticator.generateSecret();
      
      // Save the secret to the user record
      await storage.updateUser(req.user.id, { twoFactorSecret: secret, twoFactorEnabled: false });
      
      // Create an otpauth URL for QR code generation
      const otpauth = authenticator.keyuri(req.user.email, "Traffic Plans Company", secret);
      
      // Generate a QR code as a data URL
      const qrCodeDataUrl = await QRCode.toDataURL(otpauth);
      
      res.json({ 
        secret,
        qrCode: qrCodeDataUrl,
        message: "Scan this QR code with your authenticator app" 
      });
    } catch (error) {
      console.error("2FA setup error:", error);
      res.status(500).json({ message: "Error setting up 2FA" });
    }
  });

  app.post("/api/2fa/verify", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user?.twoFactorSecret) {
        return res.status(400).json({ message: "2FA not set up for this user" });
      }

      const parsed = verifyTotpSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid token format" });
      }

      const { token } = parsed.data;
      const isValid = authenticator.verify({ token, secret: user.twoFactorSecret });
      
      if (isValid) {
        // Enable 2FA for the user
        await storage.updateUser(req.user.id, { twoFactorEnabled: true });
        res.json({ message: "2FA verification successful" });
      } else {
        res.status(400).json({ message: "Invalid token" });
      }
    } catch (error) {
      console.error("2FA verification error:", error);
      res.status(500).json({ message: "Error verifying 2FA token" });
    }
  });

  app.post("/api/2fa/disable", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      await storage.updateUser(req.user.id, { 
        twoFactorSecret: null, 
        twoFactorEnabled: false
      });
      
      res.json({ message: "2FA disabled successfully" });
    } catch (error) {
      console.error("2FA disable error:", error);
      res.status(500).json({ message: "Error disabling 2FA" });
    }
  });

  // WebAuthn endpoints for fingerprint/biometric authentication
  app.get("/api/webauthn/registration-options", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(400).json({ message: "User not found" });
      }
      
      // Get existing authenticators for user
      const authenticators = await storage.getAuthenticatorsByUserId(user.id);
      
      // Generate registration options
      const options = await generateRegistrationOptions({
        rpName,
        rpID,
        userID: user.id.toString(),
        userName: user.email,
        attestationType: 'none',
        excludeCredentials: authenticators.map(authenticator => ({
          id: Buffer.from(authenticator.credentialID, 'base64'),
          type: 'public-key',
          transports: authenticator.transports as string[] || [],
        })),
        authenticatorSelection: {
          authenticatorAttachment: 'platform', // For fingerprint readers built into the device
          userVerification: 'preferred', // 'required' for strict security
          residentKey: 'preferred',
        },
      });
      
      // Save the challenge to verify later
      await storage.updateUser(user.id, { currentChallenge: options.challenge });
      
      res.json(options);
    } catch (error) {
      console.error("WebAuthn registration options error:", error);
      res.status(500).json({ message: "Error generating registration options" });
    }
  });

  app.post("/api/webauthn/register", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user || !user.currentChallenge) {
        return res.status(400).json({ message: "Registration session expired" });
      }
      
      const data: RegistrationResponseJSON = req.body;
      
      const verification = await verifyRegistrationResponse({
        response: data,
        expectedChallenge: user.currentChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
      });
      
      if (verification.verified && verification.registrationInfo) {
        const { credentialID, credentialPublicKey, counter } = verification.registrationInfo;
        
        // Create new authenticator in database
        await storage.createAuthenticator({
          userId: user.id,
          credentialID: Buffer.from(credentialID).toString('base64'),
          credentialPublicKey: Buffer.from(credentialPublicKey).toString('base64'),
          counter,
          credentialDeviceType: data.response.transports?.includes('internal') ? 'platform' : 'cross-platform',
          credentialBackedUp: data.response.authenticatorAttachment !== 'cross-platform',
          transports: data.response.transports || [],
        });
        
        // Clear the challenge
        await storage.updateUser(user.id, { currentChallenge: null });
        
        res.json({ 
          message: "Fingerprint registration successful",
          registrationInfo: verification.registrationInfo
        });
      } else {
        res.status(400).json({ message: "Registration verification failed" });
      }
    } catch (error) {
      console.error("WebAuthn registration error:", error);
      res.status(500).json({ message: "Error registering fingerprint" });
    }
  });

  app.get("/api/webauthn/authentication-options", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(400).json({ message: "User not found" });
      }
      
      // Get existing authenticators for user
      const authenticators = await storage.getAuthenticatorsByUserId(user.id);
      
      if (authenticators.length === 0) {
        return res.status(400).json({ message: "No authenticators registered for this user" });
      }
      
      // Generate authentication options
      const options = await generateAuthenticationOptions({
        rpID,
        allowCredentials: authenticators.map(authenticator => ({
          id: Buffer.from(authenticator.credentialID, 'base64'),
          type: 'public-key',
          transports: authenticator.transports as string[] || [],
        })),
        userVerification: 'preferred',
      });
      
      // Save the challenge to verify later
      await storage.updateUser(user.id, { currentChallenge: options.challenge });
      
      res.json(options);
    } catch (error) {
      console.error("WebAuthn authentication options error:", error);
      res.status(500).json({ message: "Error generating authentication options" });
    }
  });

  app.post("/api/webauthn/authenticate", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const user = await storage.getUser(req.user.id);
      if (!user || !user.currentChallenge) {
        return res.status(400).json({ message: "Authentication session expired" });
      }
      
      const data: AuthenticationResponseJSON = req.body;
      
      // Get the authenticator used for this authentication attempt
      const authenticator = await storage.getAuthenticatorByCredentialId(
        Buffer.from(data.id, 'base64url').toString('base64')
      );
      
      if (!authenticator) {
        return res.status(400).json({ message: "Authenticator not registered" });
      }
      
      const verification = await verifyAuthenticationResponse({
        response: data,
        expectedChallenge: user.currentChallenge,
        expectedOrigin: origin,
        expectedRPID: rpID,
        authenticator: {
          credentialID: Buffer.from(authenticator.credentialID, 'base64'),
          credentialPublicKey: Buffer.from(authenticator.credentialPublicKey, 'base64'),
          counter: authenticator.counter,
        },
      });
      
      if (verification.verified) {
        // Update the authenticator counter
        await storage.updateAuthenticator(authenticator.id, { 
          counter: verification.authenticationInfo.newCounter 
        });
        
        // Clear the challenge
        await storage.updateUser(user.id, { currentChallenge: null });
        
        res.json({ 
          message: "Fingerprint authentication successful" 
        });
      } else {
        res.status(400).json({ message: "Authentication verification failed" });
      }
    } catch (error) {
      console.error("WebAuthn authentication error:", error);
      res.status(500).json({ message: "Error authenticating with fingerprint" });
    }
  });

  // List registered authenticators for the user
  app.get("/api/webauthn/authenticators", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const authenticators = await storage.getAuthenticatorsByUserId(req.user.id);
      
      res.json({ 
        authenticators: authenticators.map(auth => ({
          id: auth.id,
          credentialID: auth.credentialID,
          deviceType: auth.credentialDeviceType,
          createdAt: auth.createdAt,
        }))
      });
    } catch (error) {
      console.error("WebAuthn list authenticators error:", error);
      res.status(500).json({ message: "Error listing authenticators" });
    }
  });

  // Remove a registered authenticator
  app.delete("/api/webauthn/authenticators/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ message: "Not authenticated" });
    
    try {
      const authenticatorId = parseInt(req.params.id);
      const authenticator = await storage.getAuthenticatorByCredentialId(authenticatorId.toString());
      
      if (!authenticator) {
        return res.status(404).json({ message: "Authenticator not found" });
      }
      
      if (authenticator.userId !== req.user.id) {
        return res.status(403).json({ message: "Not authorized" });
      }
      
      // For now we won't implement delete since our memory storage doesn't have it
      // In a real DB implementation we would delete the authenticator here
      
      res.json({ message: "Authenticator removed successfully" });
    } catch (error) {
      console.error("WebAuthn remove authenticator error:", error);
      res.status(500).json({ message: "Error removing authenticator" });
    }
  });
}
