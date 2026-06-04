import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut,
  setPersistence,
  inMemoryPersistence,
  browserLocalPersistence,
  User as FirebaseUser 
} from "firebase/auth";
import { 
  getFirestore, 
  doc, 
  getDoc, 
  getDocFromServer,
  setDoc, 
  updateDoc,
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc,
  deleteDoc,
  enableIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager
} from "firebase/firestore";
import firebaseConfigImport from "../../firebase-applet-config.json";
import { OnboardingAnswers, GeminiAnalysisPayload, FoodLog, SleepLog, WeightLog, RecoveryMetric } from "../types";

// Detect if there are user-configured Vite environment variables to override the placeholder config
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || firebaseConfigImport.apiKey || "",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfigImport.authDomain || "",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || firebaseConfigImport.projectId || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfigImport.storageBucket || "",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfigImport.messagingSenderId || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || firebaseConfigImport.appId || ""
};

export const isFirebaseSetupPlaceholder = (
  !firebaseConfig.apiKey || 
  firebaseConfig.apiKey.includes("Placeholder") || 
  firebaseConfig.apiKey.includes("Fake") ||
  firebaseConfig.apiKey.trim() === ""
);

export const CLOUD_SYNC_ENABLED = !isFirebaseSetupPlaceholder;

// Initialize Firebase with persistence settings conditionally
let app: any = null;
export let db: any = null;
export let auth: any = { currentUser: null };
export let googleProvider: any = null;

if (CLOUD_SYNC_ENABLED) {
  try {
    app = initializeApp(firebaseConfig);
    
    // Always use standard getFirestore without persistent local cache to prevent cross-tab or indexedDB lock stagnation hangs.
    db = getFirestore(app);
    
    auth = getAuth(app);
    
    // Explicitly enforce local persistence to prevent auth drops in sandboxed iframe scenarios
    setPersistence(auth, browserLocalPersistence).catch(() => {
      setPersistence(auth, inMemoryPersistence);
    });
    
    googleProvider = new GoogleAuthProvider();
  } catch (error) {
    console.error("Firebase fail-safe initialization aborted:", error);
  }
}

// --- Firestore Error Handling Interface as per Skill document ---
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  const isOffline = !navigator.onLine || 
                    errMsg.toLowerCase().includes("offline") || 
                    errMsg.toLowerCase().includes("unreachable") || 
                    errMsg.toLowerCase().includes("network") || 
                    errMsg.toLowerCase().includes("unavailable");

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };

  if (isOffline) {
    console.warn(`[Vaelor Offline Safeguard] Firestore client offline during '${operationType}' operation at path '${path}'. Dynamic cache and queues remain active.`);
    return;
  }

  console.error("Firestore Error Managed: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// --- High-Level Database Integrations ---

export interface VaelorUserDoc {
  uid: string;
  name: string;
  email: string;
  createdAt: string;
  profileCompleted: boolean;
  onboardingAnswers: OnboardingAnswers | null;
  onboardingAnalysis?: GeminiAnalysisPayload | null;
  subscriptionTier?: string;
}

/**
 * Handle user check and creation inside Firestore upon first Google Sign-In.
 */
export async function syncUserOnLogin(
  firebaseUser: FirebaseUser, 
  onboardingAnswersBackup: OnboardingAnswers | null,
  onboardingAnalysisBackup?: GeminiAnalysisPayload | null
): Promise<VaelorUserDoc> {
  if (!CLOUD_SYNC_ENABLED) {
    return {
      uid: "guest",
      name: "Elite Athlete",
      email: "guest@vaelor.local",
      createdAt: new Date().toISOString(),
      profileCompleted: onboardingAnswersBackup !== null,
      onboardingAnswers: onboardingAnswersBackup,
      onboardingAnalysis: onboardingAnalysisBackup || null,
      subscriptionTier: "pro"
    };
  }

  const userRef = doc(db, "users", firebaseUser.uid);
  const pathForError = `users/${firebaseUser.uid}`;
  
  try {
    const s = await getDoc(userRef);
    if (s.exists()) {
      const data = s.data() as VaelorUserDoc;
      return data;
    } else {
      const newDoc: VaelorUserDoc = {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || "Elite Athlete",
        email: firebaseUser.email || "",
        createdAt: new Date().toISOString(),
        profileCompleted: onboardingAnswersBackup !== null,
        onboardingAnswers: onboardingAnswersBackup,
        onboardingAnalysis: onboardingAnalysisBackup || null,
        subscriptionTier: "pro"
      };
      await setDoc(userRef, newDoc);
      return newDoc;
    }
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    const isOfflineErr = !navigator.onLine || 
                         errMsg.toLowerCase().includes("offline") || 
                         errMsg.toLowerCase().includes("unreachable") || 
                         errMsg.toLowerCase().includes("network") || 
                         errMsg.toLowerCase().includes("unavailable");

    if (isOfflineErr) {
      console.warn("[Vaelor Offline Safeguard] User login sync encountered offline/network-restricted environment. Generating dynamic fallback utilizing localStorage or inputs.", err);
      
      let answers: OnboardingAnswers | null = onboardingAnswersBackup;
      let analysis: GeminiAnalysisPayload | null = onboardingAnalysisBackup || null;
      try {
        const storedAnswers = localStorage.getItem("vaelor_onboarding_answers");
        if (storedAnswers) answers = JSON.parse(storedAnswers);
        const storedAnalysis = localStorage.getItem("vaelor_onboarding_analysis");
        if (storedAnalysis) analysis = JSON.parse(storedAnalysis);
      } catch (e) {
        console.warn("Failed to parse local stored variables falling back to parameters.", e);
      }

      return {
        uid: firebaseUser.uid,
        name: firebaseUser.displayName || "Elite Athlete",
        email: firebaseUser.email || "",
        createdAt: new Date().toISOString(),
        profileCompleted: answers !== null,
        onboardingAnswers: answers,
        onboardingAnalysis: analysis,
        subscriptionTier: "pro"
      };
    }

    handleFirestoreError(err, OperationType.WRITE, pathForError);
    
    // Return a domestic fallback instead of crashing React with an unhandled rejection
    let answers: OnboardingAnswers | null = onboardingAnswersBackup;
    let analysis: GeminiAnalysisPayload | null = onboardingAnalysisBackup || null;
    try {
      const storedAnswers = localStorage.getItem("vaelor_onboarding_answers");
      if (storedAnswers) answers = JSON.parse(storedAnswers);
      const storedAnalysis = localStorage.getItem("vaelor_onboarding_analysis");
      if (storedAnalysis) analysis = JSON.parse(storedAnalysis);
    } catch (e) {
      console.warn("Failed to parse local stored variables falling back to parameters.", e);
    }
    
    return {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || "Elite Athlete",
      email: firebaseUser.email || "",
      createdAt: new Date().toISOString(),
      profileCompleted: answers !== null,
      onboardingAnswers: answers,
      onboardingAnalysis: analysis,
      subscriptionTier: "pro"
    };
  }
}

/**
 * Update onboarding answers and analysis inside secure firestore storage
 */
export async function updateOnboardingProfile(
  userId: string, 
  answers: OnboardingAnswers,
  analysis: GeminiAnalysisPayload
): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const userRef = doc(db, "users", userId);
  const pathForError = `users/${userId}`;
  try {
    await setDoc(userRef, {
      uid: userId,
      email: auth.currentUser?.email || "",
      profileCompleted: true,
      onboardingAnswers: answers,
      onboardingAnalysis: analysis
    }, { merge: true });
    
    // VERIFICATION: Read back immediately per requirements
    const verificationSnap = await getDoc(userRef);
    if (verificationSnap.exists()) {
      const vData = verificationSnap.data();
      const hasAnswers = !!vData?.onboardingAnswers;
      const hasAnalysis = !!vData?.onboardingAnalysis;
      const isComplete = vData?.profileCompleted === true;
      
      console.log(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: SUCCESS`);
      console.log(`[Vaelor Diagnostic Sync] Firestore Write Path: users/${userId}`);
      console.log(`[Vaelor Diagnostic Sync] Readback fields - profileCompleted: ${isComplete}, hasAnswers: ${hasAnswers}, hasAnalysis: ${hasAnalysis}`);
    } else {
      console.error(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: FAILED (Readback missing document)`);
    }
    
  } catch (err) {
    console.error(`[Vaelor Diagnostic Sync] Onboarding Saved To Firestore: FAILED (Write error)`, err);
    handleFirestoreError(err, OperationType.UPDATE, pathForError);
  }
}


// FOOD LOG OPERATIONS
export async function fetchUserFoodLogs(userId: string): Promise<FoodLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  const path = "foodLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FoodLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserFoodLog(userId: string, foodLog: FoodLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `foodLogs/${foodLog.id}`;
  try {
    await setDoc(doc(db, "foodLogs", foodLog.id), {
      ...foodLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserFoodLog(userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `foodLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "foodLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// SLEEP LOG OPERATIONS
export async function fetchUserSleepLogs(userId: string): Promise<SleepLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  const path = "sleepLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SleepLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserSleepLog(userId: string, sleepLog: SleepLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `sleepLogs/${sleepLog.id}`;
  try {
    await setDoc(doc(db, "sleepLogs", sleepLog.id), {
      ...sleepLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserSleepLog(userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `sleepLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "sleepLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// WEIGHT LOG OPERATIONS
export async function fetchUserWeightLogs(userId: string): Promise<WeightLog[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  const path = "weightLogs";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as WeightLog));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserWeightLog(userId: string, weightLog: WeightLog): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `weightLogs/${weightLog.id}`;
  try {
    await setDoc(doc(db, "weightLogs", weightLog.id), {
      ...weightLog,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserWeightLog(userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `weightLogs/${logId}`;
  try {
    await deleteDoc(doc(db, "weightLogs", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// RECOVERY METRIC OPERATIONS
export async function fetchUserRecoveryMetrics(userId: string): Promise<RecoveryMetric[]> {
  if (!CLOUD_SYNC_ENABLED) return [];

  const path = "recoveryMetrics";
  try {
    const q = query(collection(db, path), where("userId", "==", userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as RecoveryMetric));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveUserRecoveryMetric(userId: string, recoveryMetric: RecoveryMetric): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `recoveryMetrics/${recoveryMetric.id}`;
  try {
    await setDoc(doc(db, "recoveryMetrics", recoveryMetric.id), {
      ...recoveryMetric,
      userId
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteUserRecoveryMetric(userId: string, logId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `recoveryMetrics/${logId}`;
  try {
    await deleteDoc(doc(db, "recoveryMetrics", logId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function eraseUserCloudData(userId: string): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  const path = `users/${userId}/erase`;
  try {
    const userRef = doc(db, "users", userId);
    await setDoc(userRef, {
      uid: userId,
      email: auth.currentUser?.email || "",
      profileCompleted: false,
      onboardingAnswers: null,
      onboardingAnalysis: null
    }, { merge: true });

    const collectionsToPurge = ["foodLogs", "sleepLogs", "weightLogs", "recoveryMetrics"];
    for (const colName of collectionsToPurge) {
      const q = query(collection(db, colName), where("userId", "==", userId));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, colName, d.id));
      }
    }
    console.log(`[Vaelor Cloud Purge] Successfully erased all Firestore data for user ${userId}`);
  } catch (err) {
    console.error("Failed to erase user cloud data:", err);
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Google Authentication Actions
export async function loginWithGoogle(): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  try {
    const result = await signInWithPopup(auth, googleProvider);
  } catch (err) {
    console.error("Authentication popup failed: ", err);
    throw err;
  }
}

export async function logoutUser(): Promise<void> {
  if (!CLOUD_SYNC_ENABLED) return;

  try {
    await signOut(auth);
  } catch (err) {
    console.error("Sign-out failed: ", err);
  }
}
