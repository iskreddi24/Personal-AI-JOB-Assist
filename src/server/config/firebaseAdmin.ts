import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import type { Request, Response, NextFunction } from 'express';
import firebaseConfig from '../../../firebase-applet-config.json';

if (!getApps().length) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export const adminAuth = getAuth(getApp());

// Server-side runtime single-owner lock (first verified user claims the server session if OWNER_EMAIL env var is not explicitly pinned)
let claimedOwnerUid: string | null = null;

export interface AuthenticatedRequest extends Request {
  owner?: DecodedIdToken;
}

export async function verifyFirebaseBearerToken(token: string): Promise<DecodedIdToken> {
  const decoded = await adminAuth.verifyIdToken(token);
  if (!decoded.email_verified) {
    throw new Error('Email must be verified to access this private workspace.');
  }

  const configuredOwnerEmail = process.env.OWNER_EMAIL?.trim().toLowerCase();
  if (configuredOwnerEmail && decoded.email?.toLowerCase() !== configuredOwnerEmail) {
    throw new Error('Access denied: This account does not match the configured OWNER_EMAIL.');
  }

  if (!configuredOwnerEmail) {
    if (!claimedOwnerUid) {
      claimedOwnerUid = decoded.uid;
    } else if (claimedOwnerUid !== decoded.uid) {
      throw new Error('Access denied: This private assistant is locked to another owner account.');
    }
  }

  return decoded;
}

export const requireOwnerAuth = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized: Empty Bearer token' });
  }

  try {
    req.owner = await verifyFirebaseBearerToken(token);
    return next();
  } catch (err: any) {
    return res.status(403).json({
      error: err?.message || 'Unauthorized: Invalid or expired authentication token.',
    });
  }
};
