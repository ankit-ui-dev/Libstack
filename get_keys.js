import { initializeApp, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import fs from "fs";

// Need to read from firebase-blueprint.json to see if there's mock data, or maybe we can't because we don't have the private key for the live DB.
