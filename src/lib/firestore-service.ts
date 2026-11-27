import { deleteApp, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  signOut as fbSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getStackFootprint, SKU_CATALOGUE, SKU_MAP } from './catalogue';
import { DEMO_STACKS } from './demo-data';
import {
  findContainingZone,
  STOCKABLE_ZONES,
  TOTAL_STOCKABLE_SQ_FT,
} from './facility';
import { getFirebaseServices } from './firebase';
import {
  ROLE_LABELS,
  type ActorContext,
  type ApprovalRequest,
  type AuditLogEntry,
  type DamagedPieceRecord,
  type DamageReason,
  type LoadLineItem,
  type OutboundDelivery,
  type ReceivedLoad,
  type StackSnapshot,
  type UserProfile,
  type UserRole,
  type WarehouseStack,
} from './types';

let seedInFlight: Promise<void> | null = null;

export function generateAccessCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function formatActorAttribution(actor: ActorContext): {
  actorName: string;
  actorUid: string;
  actorRole: UserRole;
  performedBySeniorUid: string | null;
  performedBySeniorName: string | null;
  onBehalfOfUid: string | null;
  onBehalfOfName: string | null;
  isDirectSeniorAuthority: boolean;
} {
  if (actor.onBehalfOf) {
    const actualRoleLabel = ROLE_LABELS[actor.profile.role];
    return {
      actorName: `${actor.onBehalfOf.name} (via ${actualRoleLabel} ${actor.profile.name})`,
      actorUid: actor.onBehalfOf.uid,
      actorRole: actor.onBehalfOf.role,
      performedBySeniorUid: actor.profile.uid,
      performedBySeniorName: actor.profile.name,
      onBehalfOfUid: actor.onBehalfOf.uid,
      onBehalfOfName: actor.onBehalfOf.name,
      isDirectSeniorAuthority: actor.onBehalfOf.role === 'senior_manager',
    };
  }
  return {
    actorName: actor.profile.name,
    actorUid: actor.profile.uid,
    actorRole: actor.effectiveRole,
    performedBySeniorUid: null,
    performedBySeniorName: null,
    onBehalfOfUid: null,
    onBehalfOfName: null,
    isDirectSeniorAuthority: actor.effectiveRole === 'senior_manager',
  };
}

export function toStackSnapshot(
  stack: WarehouseStack | StackSnapshot
): StackSnapshot {
  const skuDef = SKU_MAP[stack.sku];
  const computedZone =
    stack.zoneId ??
    (skuDef
      ? (() => {
          const { widthIn, depthIn } = getStackFootprint(
            skuDef,
            stack.casesAcross,
            stack.casesDeep,
            stack.rotated
          );
          return findContainingZone(stack.xIn, stack.yIn, widthIn, depthIn);
        })()
      : null);

  return {
    id: stack.id,
    sku: stack.sku,
    xIn: stack.xIn,
    yIn: stack.yIn,
    zoneId: computedZone,
    casesAcross: stack.casesAcross,
    casesDeep: stack.casesDeep,
    layers: stack.layers,
    totalCases: stack.totalCases,
    rotated: stack.rotated,
    receivedDate: stack.receivedDate,
    mfgDate: stack.mfgDate,
    expiryDate: stack.expiryDate,
    loadId: stack.loadId ?? null,
  };
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = getFirebaseServices();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  return snap.data() as UserProfile;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const { db } = getFirebaseServices();
  await setDoc(doc(db, 'users', profile.uid), profile, { merge: true });
}

export async function updateUserPresence(
  uid: string,
  isOnline: boolean,
  accessCode?: string
): Promise<void> {
  const { db } = getFirebaseServices();
  const payload: Partial<UserProfile> = {
    isOnline,
    lastSeen: new Date().toISOString(),
  };
  if (accessCode) {
    payload.accessCode = accessCode;
  }
  await setDoc(doc(db, 'users', uid), payload, { merge: true });
}

/**
 * Registers a new staff member using a secondary Firebase App instance so the
 * currently logged-in Senior Manager stays signed in.
 */
export async function registerStaffAccount(input: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}): Promise<UserProfile> {
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  const secondaryApp = initializeApp(
    firebaseConfig,
    `StaffRegistrar-${Date.now()}`
  );
  try {
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(
      secondaryAuth,
      input.email.trim(),
      input.password
    );
    await updateProfile(cred.user, { displayName: input.name.trim() });
    const profile: UserProfile = {
      uid: cred.user.uid,
      name: input.name.trim(),
      email: input.email.trim(),
      role: input.role,
      canEasySwitch: input.role === 'senior_manager',
      isOnline: false,
      lastSeen: new Date().toISOString(),
      accessCode: generateAccessCode(),
      createdAt: new Date().toISOString(),
    };
    await saveUserProfile(profile);
    await fbSignOut(secondaryAuth);
    return profile;
  } finally {
    await deleteApp(secondaryApp);
  }
}

export async function ensureFirestoreSeeded(actorName: string): Promise<boolean> {
  if (seedInFlight) {
    await seedInFlight;
    return false;
  }

  let didSeed = false;
  seedInFlight = (async () => {
    const { db } = getFirebaseServices();
    const existing = await getDocs(query(collection(db, 'stacks'), limit(1)));
    if (!existing.empty) return;

    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);

    for (const sku of SKU_CATALOGUE) {
      batch.set(doc(db, 'skus', sku.sku), sku);
    }

    for (const zone of STOCKABLE_ZONES) {
      batch.set(doc(db, 'zones', zone.id), {
        id: zone.id,
        name: zone.name,
        subtitle: zone.subtitle,
        areaSqFt: zone.areaSqFt,
        polygonFt: zone.polygonFt.map(([x, y]) => ({ x, y })),
        totalStockableSqFt: TOTAL_STOCKABLE_SQ_FT,
      });
    }

    for (const stack of DEMO_STACKS) {
      const snap = toStackSnapshot(stack);
      const fullDoc: WarehouseStack = {
        ...snap,
        status: 'approved',
        pendingAction: null,
        approvedSnapshot: snap,
        updatedAt: nowIso,
        updatedBy: actorName,
        approvedAt: nowIso,
        approvedBy: 'System Seed',
      };
      batch.set(doc(db, 'stacks', stack.id), fullDoc);
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    batch.set(auditRef, {
      event_type: 'seed',
      summary:
        'Seeded 26 SKUs, 5 stockable zones, and 29 demo stacks (2,009 cases)',
      actor_name: actorName,
      actor_role: 'system',
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);

    await batch.commit();
    didSeed = true;
  })();

  try {
    await seedInFlight;
  } finally {
    seedInFlight = null;
  }
  return didSeed;
}

export interface RealtimeSubscriptionsCallbacks {
  onStacks: (stacks: WarehouseStack[]) => void;
  onLoads: (loads: ReceivedLoad[]) => void;
  onOutbound: (deliveries: OutboundDelivery[]) => void;
  onDamagedPieces: (records: DamagedPieceRecord[]) => void;
  onApprovalRequests: (requests: ApprovalRequest[]) => void;
  onAuditLogs: (logs: AuditLogEntry[]) => void;
  onUsers: (users: UserProfile[]) => void;
  onError: (err: Error) => void;
}

export function subscribeToWarehouseCollections(
  cb: RealtimeSubscriptionsCallbacks
): () => void {
  const { db } = getFirebaseServices();

  const unsubStacks = onSnapshot(
    collection(db, 'stacks'),
    (snap) => {
      cb.onStacks(
        snap.docs.map((d) => ({
          ...(d.data() as WarehouseStack),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubLoads = onSnapshot(
    query(collection(db, 'loads'), orderBy('receivedAt', 'desc'), limit(50)),
    (snap) => {
      cb.onLoads(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<ReceivedLoad, 'id'>),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubOutbound = onSnapshot(
    query(
      collection(db, 'outbound_deliveries'),
      orderBy('dispatchedAt', 'desc'),
      limit(60)
    ),
    (snap) => {
      cb.onOutbound(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<OutboundDelivery, 'id'>),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubDamaged = onSnapshot(
    query(
      collection(db, 'damaged_pieces'),
      orderBy('reportedAt', 'desc'),
      limit(100)
    ),
    (snap) => {
      cb.onDamagedPieces(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<DamagedPieceRecord, 'id'>),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubApprovals = onSnapshot(
    query(
      collection(db, 'approval_requests'),
      orderBy('submitted_at', 'desc'),
      limit(100)
    ),
    (snap) => {
      cb.onApprovalRequests(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<ApprovalRequest, 'id'>),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubAudit = onSnapshot(
    query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'), limit(80)),
    (snap) => {
      cb.onAuditLogs(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<AuditLogEntry, 'id'>),
          id: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  const unsubUsers = onSnapshot(
    collection(db, 'users'),
    (snap) => {
      cb.onUsers(
        snap.docs.map((d) => ({
          ...(d.data() as UserProfile),
          uid: d.id,
        }))
      );
    },
    (err) => cb.onError(err)
  );

  return () => {
    unsubStacks();
    unsubLoads();
    unsubOutbound();
    unsubDamaged();
    unsubApprovals();
    unsubAudit();
    unsubUsers();
  };
}

export async function submitAddStack(
  newStack: WarehouseStack,
  actor: ActorContext,
  loadLink?: { load: ReceivedLoad; lineIndex: number } | null
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const afterSnap = toStackSnapshot(newStack);
  const batch = writeBatch(db);

  if (attr.isDirectSeniorAuthority) {
    batch.set(doc(db, 'stacks', newStack.id), {
      ...afterSnap,
      status: 'approved',
      pendingAction: null,
      approvedSnapshot: afterSnap,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: nowIso,
      approvedBy: attr.actorName,
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_approved',
      summary: `Senior Manager added & authorised ${newStack.id} (${newStack.sku}, ${newStack.totalCases} cases)`,
      actor_name: attr.actorName,
      actor_role: 'senior_manager',
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: newStack.id,
      load_id: newStack.loadId ?? null,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  } else {
    batch.set(doc(db, 'stacks', newStack.id), {
      ...afterSnap,
      status: 'pending',
      pendingAction: 'add',
      approvedSnapshot: null,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'approval_requests')), {
      stack_id: newStack.id,
      action_type: 'add',
      before_snapshot: null,
      after_snapshot: afterSnap,
      submitted_by: attr.actorName,
      submitted_by_uid: attr.actorUid,
      performed_by_senior_uid: attr.performedBySeniorUid,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_uid: attr.onBehalfOfUid,
      on_behalf_of_name: attr.onBehalfOfName,
      submitted_at: nowIso,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    } satisfies Omit<ApprovalRequest, 'id'>);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_pending',
      summary: `Added ${newStack.id} (${newStack.sku}, ${newStack.totalCases} cases) — pending approval`,
      actor_name: attr.actorName,
      actor_role: attr.actorRole,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: newStack.id,
      load_id: newStack.loadId ?? null,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  }

  if (loadLink) {
    const updatedItems = loadLink.load.lineItems.map((item, idx) =>
      idx === loadLink.lineIndex
        ? { ...item, placedOnMap: true, placedStackId: newStack.id }
        : item
    );
    batch.update(doc(db, 'loads', loadLink.load.id), {
      lineItems: updatedItems,
    });
  }

  await batch.commit();
}

export async function submitMoveStack(
  existing: WarehouseStack,
  xIn: number,
  yIn: number,
  rotated: boolean,
  actor: ActorContext
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const beforeSnap = toStackSnapshot(existing);
  const skuDef = SKU_MAP[existing.sku];
  const nextZoneId = skuDef
    ? (() => {
        const { widthIn, depthIn } = getStackFootprint(
          skuDef,
          existing.casesAcross,
          existing.casesDeep,
          rotated
        );
        return findContainingZone(xIn, yIn, widthIn, depthIn);
      })()
    : beforeSnap.zoneId ?? null;
  const afterSnap: StackSnapshot = {
    ...beforeSnap,
    xIn,
    yIn,
    zoneId: nextZoneId,
    rotated,
  };
  const preservedApproved =
    existing.approvedSnapshot !== undefined
      ? existing.approvedSnapshot
      : existing.status === 'pending'
        ? null
        : beforeSnap;

  const batch = writeBatch(db);

  if (attr.isDirectSeniorAuthority) {
    batch.set(doc(db, 'stacks', existing.id), {
      ...afterSnap,
      status: 'approved',
      pendingAction: null,
      approvedSnapshot: afterSnap,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: nowIso,
      approvedBy: attr.actorName,
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_approved',
      summary: `Senior Manager moved & authorised ${existing.id} (${existing.sku}) to (${xIn}", ${yIn}")`,
      actor_name: attr.actorName,
      actor_role: 'senior_manager',
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  } else {
    batch.set(doc(db, 'stacks', existing.id), {
      ...afterSnap,
      status: 'pending',
      pendingAction: 'move',
      approvedSnapshot: preservedApproved,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: existing.approvedAt ?? '',
      approvedBy: existing.approvedBy ?? '',
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'approval_requests')), {
      stack_id: existing.id,
      action_type: 'move',
      before_snapshot: beforeSnap,
      after_snapshot: afterSnap,
      submitted_by: attr.actorName,
      submitted_by_uid: attr.actorUid,
      performed_by_senior_uid: attr.performedBySeniorUid,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_uid: attr.onBehalfOfUid,
      on_behalf_of_name: attr.onBehalfOfName,
      submitted_at: nowIso,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    } satisfies Omit<ApprovalRequest, 'id'>);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_pending',
      summary: `Moved ${existing.id} (${existing.sku}) to (${xIn}", ${yIn}") — pending approval`,
      actor_name: attr.actorName,
      actor_role: attr.actorRole,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  }

  await batch.commit();
}

export async function submitDispatchStack(
  existing: WarehouseStack,
  casesToDispatch: number,
  actor: ActorContext,
  reasonNote?: string
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const beforeSnap = toStackSnapshot(existing);
  const remaining = Math.max(0, existing.totalCases - casesToDispatch);
  const perLayer = Math.max(1, existing.casesAcross * existing.casesDeep);
  const afterSnap: StackSnapshot = {
    ...beforeSnap,
    totalCases: remaining,
    layers: remaining > 0 ? Math.ceil(remaining / perLayer) : 0,
  };
  const preservedApproved =
    existing.approvedSnapshot !== undefined
      ? existing.approvedSnapshot
      : existing.status === 'pending'
        ? null
        : beforeSnap;

  const batch = writeBatch(db);
  const suffix = reasonNote ? ` (${reasonNote})` : '';

  if (attr.isDirectSeniorAuthority) {
    if (remaining <= 0) {
      batch.delete(doc(db, 'stacks', existing.id));
    } else {
      batch.set(doc(db, 'stacks', existing.id), {
        ...afterSnap,
        status: 'approved',
        pendingAction: null,
        approvedSnapshot: afterSnap,
        updatedAt: nowIso,
        updatedBy: attr.actorName,
        approvedAt: nowIso,
        approvedBy: attr.actorName,
      } satisfies WarehouseStack);
    }

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_approved',
      summary: `Senior Manager deducted ${casesToDispatch} cases from ${existing.id} (${existing.sku})${suffix}`,
      actor_name: attr.actorName,
      actor_role: 'senior_manager',
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  } else {
    batch.set(doc(db, 'stacks', existing.id), {
      ...afterSnap,
      status: 'pending',
      pendingAction: 'dispatch',
      approvedSnapshot: preservedApproved,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: existing.approvedAt ?? '',
      approvedBy: existing.approvedBy ?? '',
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'approval_requests')), {
      stack_id: existing.id,
      action_type: 'dispatch',
      before_snapshot: beforeSnap,
      after_snapshot: afterSnap,
      submitted_by: attr.actorName,
      submitted_by_uid: attr.actorUid,
      performed_by_senior_uid: attr.performedBySeniorUid,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_uid: attr.onBehalfOfUid,
      on_behalf_of_name: attr.onBehalfOfName,
      submitted_at: nowIso,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    } satisfies Omit<ApprovalRequest, 'id'>);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_pending',
      summary: `Deducted ${casesToDispatch} cases from ${existing.id} (${existing.sku}, ${beforeSnap.totalCases} → ${remaining})${suffix} — pending approval`,
      actor_name: attr.actorName,
      actor_role: attr.actorRole,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  }

  await batch.commit();
}

export async function submitDeleteStack(
  existing: WarehouseStack,
  actor: ActorContext
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const beforeSnap = toStackSnapshot(existing);
  const preservedApproved =
    existing.approvedSnapshot !== undefined
      ? existing.approvedSnapshot
      : existing.status === 'pending'
        ? null
        : beforeSnap;

  const batch = writeBatch(db);

  if (attr.isDirectSeniorAuthority) {
    batch.delete(doc(db, 'stacks', existing.id));
    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_approved',
      summary: `Senior Manager removed stack ${existing.id} (${existing.sku})`,
      actor_name: attr.actorName,
      actor_role: 'senior_manager',
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  } else {
    batch.set(doc(db, 'stacks', existing.id), {
      ...beforeSnap,
      totalCases: 0,
      layers: 0,
      status: 'pending',
      pendingAction: 'delete',
      approvedSnapshot: preservedApproved,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: existing.approvedAt ?? '',
      approvedBy: existing.approvedBy ?? '',
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'approval_requests')), {
      stack_id: existing.id,
      action_type: 'delete',
      before_snapshot: beforeSnap,
      after_snapshot: null,
      submitted_by: attr.actorName,
      submitted_by_uid: attr.actorUid,
      performed_by_senior_uid: attr.performedBySeniorUid,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_uid: attr.onBehalfOfUid,
      on_behalf_of_name: attr.onBehalfOfName,
      submitted_at: nowIso,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    } satisfies Omit<ApprovalRequest, 'id'>);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_pending',
      summary: `Requested removal of ${existing.id} (${existing.sku}) — pending approval`,
      actor_name: attr.actorName,
      actor_role: attr.actorRole,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  }

  await batch.commit();
}

export async function approveApprovalRequest(
  req: ApprovalRequest,
  currentStack: WarehouseStack | undefined,
  otherPendingForSameStack: ApprovalRequest[],
  reviewer: UserProfile
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  batch.update(doc(db, 'approval_requests', req.id), {
    status: 'approved',
    reviewed_by: reviewer.name,
    reviewed_at: nowIso,
  });

  const targetCases =
    req.after_snapshot?.totalCases ?? currentStack?.totalCases ?? 0;

  if (req.action_type === 'delete' || targetCases <= 0) {
    batch.delete(doc(db, 'stacks', req.stack_id));
  } else if (req.after_snapshot || currentStack) {
    const baseSnap = req.after_snapshot ?? toStackSnapshot(currentStack!);
    const hasMorePending = otherPendingForSameStack.length > 0;
    batch.set(doc(db, 'stacks', req.stack_id), {
      ...baseSnap,
      status: hasMorePending ? 'pending' : 'approved',
      pendingAction: hasMorePending ? currentStack?.pendingAction ?? null : null,
      approvedSnapshot: baseSnap,
      updatedAt: currentStack?.updatedAt ?? nowIso,
      updatedBy: currentStack?.updatedBy ?? req.submitted_by,
      approvedAt: nowIso,
      approvedBy: reviewer.name,
    } satisfies WarehouseStack);
  }

  batch.set(doc(collection(db, 'audit_logs')), {
    event_type: 'stack_approved',
    summary: `Senior Manager approved ${req.action_type.toUpperCase()} on ${req.stack_id}`,
    actor_name: reviewer.name,
    actor_role: 'senior_manager',
    stack_id: req.stack_id,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);

  await batch.commit();
}

export async function rejectApprovalRequest(
  req: ApprovalRequest,
  currentStack: WarehouseStack | undefined,
  reason: string,
  reviewer: UserProfile
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const cleanReason = reason.trim() || 'Rejected by Senior Manager';
  const batch = writeBatch(db);

  batch.update(doc(db, 'approval_requests', req.id), {
    status: 'rejected',
    reviewed_by: reviewer.name,
    reviewed_at: nowIso,
    rejection_reason: cleanReason,
  });

  if (req.action_type === 'add' || req.before_snapshot === null) {
    batch.delete(doc(db, 'stacks', req.stack_id));
  } else {
    const revertSnap = req.before_snapshot;
    const approvedBase = currentStack?.approvedSnapshot ?? revertSnap;
    batch.set(doc(db, 'stacks', req.stack_id), {
      ...revertSnap,
      status: 'approved',
      pendingAction: null,
      approvedSnapshot: approvedBase,
      updatedAt: nowIso,
      updatedBy: reviewer.name,
      approvedAt: currentStack?.approvedAt ?? nowIso,
      approvedBy: currentStack?.approvedBy ?? reviewer.name,
    } satisfies WarehouseStack);
  }

  batch.set(doc(collection(db, 'audit_logs')), {
    event_type: 'stack_rejected',
    summary: `Rejected ${req.action_type.toUpperCase()} on ${req.stack_id}: ${cleanReason}`,
    actor_name: reviewer.name,
    actor_role: 'senior_manager',
    stack_id: req.stack_id,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);

  await batch.commit();
}

export async function logReceivedLoad(
  input: {
    supplier: string;
    poNumber: string;
    vehicleNumber: string;
    receivedDate: string;
    receivedTime: string;
    lineItems: LoadLineItem[];
  },
  actor: ActorContext
): Promise<string> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const loadRef = await addDoc(collection(db, 'loads'), {
    supplier: input.supplier.trim(),
    poNumber: input.poNumber.trim(),
    vehicleNumber: input.vehicleNumber.trim(),
    receivedDate: input.receivedDate,
    receivedTime: input.receivedTime,
    receivedAt: nowIso,
    loggedBy: attr.actorName,
    loggedByUid: attr.actorUid,
    performedBySeniorName: attr.performedBySeniorName,
    onBehalfOfName: attr.onBehalfOfName,
    lineItems: input.lineItems,
  } satisfies Omit<ReceivedLoad, 'id'>);

  const totalReceived = input.lineItems.reduce(
    (sum, item) => sum + item.casesReceived,
    0
  );

  await addDoc(collection(db, 'audit_logs'), {
    event_type: 'load_received',
    summary: `Truck ${input.vehicleNumber.trim()} (${input.poNumber.trim()}) from ${input.supplier.trim()}: ${totalReceived} cases logged`,
    actor_name: attr.actorName,
    actor_role: attr.actorRole,
    performed_by_senior_name: attr.performedBySeniorName,
    on_behalf_of_name: attr.onBehalfOfName,
    load_id: loadRef.id,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);

  return loadRef.id;
}

export async function logOutboundDelivery(
  input: {
    customerRef: string;
    vehicleNumber: string;
    dispatchedDate: string;
    dispatchedTime: string;
    sourceStack: WarehouseStack;
    casesDispatched: number;
    followedFifo: boolean;
  },
  actor: ActorContext
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);

  await addDoc(collection(db, 'outbound_deliveries'), {
    customerRef: input.customerRef.trim(),
    vehicleNumber: input.vehicleNumber.trim(),
    dispatchedDate: input.dispatchedDate,
    dispatchedTime: input.dispatchedTime,
    dispatchedAt: nowIso,
    sku: input.sourceStack.sku,
    sourcePileId: input.sourceStack.id,
    casesDispatched: input.casesDispatched,
    followedFifo: input.followedFifo,
    status: attr.isDirectSeniorAuthority ? 'approved' : 'pending',
    loggedBy: attr.actorName,
    loggedByUid: attr.actorUid,
    performedBySeniorName: attr.performedBySeniorName,
    onBehalfOfName: attr.onBehalfOfName,
  } satisfies Omit<OutboundDelivery, 'id'>);

  await submitDispatchStack(
    input.sourceStack,
    input.casesDispatched,
    actor,
    `Outbound ${input.customerRef.trim()} · ${input.vehicleNumber.trim()}`
  );
}

export async function logDamagedPieces(
  input: {
    loadId: string;
    poNumber: string;
    supplier: string;
    sku: string;
    damagedPieces: number;
    reason: DamageReason;
    notes: string;
    reportedDate: string;
  },
  actor: ActorContext
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);

  await addDoc(collection(db, 'damaged_pieces'), {
    loadId: input.loadId,
    poNumber: input.poNumber,
    supplier: input.supplier,
    sku: input.sku,
    damagedPieces: input.damagedPieces,
    reason: input.reason,
    notes: input.notes.trim(),
    reportedBy: attr.actorName,
    reportedByUid: attr.actorUid,
    reportedDate: input.reportedDate,
    reportedAt: nowIso,
    performedBySeniorName: attr.performedBySeniorName,
    onBehalfOfName: attr.onBehalfOfName,
  } satisfies Omit<DamagedPieceRecord, 'id'>);

  await addDoc(collection(db, 'audit_logs'), {
    event_type: 'damaged_pieces',
    summary: `Damaged quarantine: ${input.damagedPieces} pcs of ${input.sku} (Load PO ${input.poNumber}) [${input.reason}]`,
    actor_name: attr.actorName,
    actor_role: attr.actorRole,
    performed_by_senior_name: attr.performedBySeniorName,
    on_behalf_of_name: attr.onBehalfOfName,
    load_id: input.loadId,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);
}

export async function logEasySwitchEvent(
  actualUser: UserProfile,
  targetStaff: UserProfile,
  action: 'enter' | 'exit'
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  await addDoc(collection(db, 'audit_logs'), {
    event_type: 'easy_switch',
    summary:
      action === 'enter'
        ? `Easy Switch: ${actualUser.name} (${ROLE_LABELS[actualUser.role]}) switched into ${targetStaff.name} (${ROLE_LABELS[targetStaff.role]})`
        : `Easy Switch Exit: ${actualUser.name} exited ${targetStaff.name} (${ROLE_LABELS[targetStaff.role]}) session`,
    actor_name: actualUser.name,
    actor_role: actualUser.role,
    performed_by_actual_name: actualUser.name,
    on_behalf_of_name: targetStaff.name,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);
}

export async function submitResizeStack(
  existing: WarehouseStack,
  nextDims: {
    casesAcross: number;
    casesDeep: number;
    layers: number;
    totalCases: number;
  },
  actor: ActorContext
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const attr = formatActorAttribution(actor);
  const beforeSnap = toStackSnapshot(existing);
  const afterSnap: StackSnapshot = {
    ...beforeSnap,
    casesAcross: nextDims.casesAcross,
    casesDeep: nextDims.casesDeep,
    layers: nextDims.layers,
    maxLayers: nextDims.layers,
    totalCases: nextDims.totalCases,
    currentCases: nextDims.totalCases,
  };
  const preservedApproved =
    existing.approvedSnapshot !== undefined
      ? existing.approvedSnapshot
      : existing.status === 'pending'
        ? null
        : beforeSnap;

  const batch = writeBatch(db);

  if (attr.isDirectSeniorAuthority) {
    batch.set(doc(db, 'stacks', existing.id), {
      ...afterSnap,
      status: 'approved',
      pendingAction: null,
      approvedSnapshot: afterSnap,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: nowIso,
      approvedBy: attr.actorName,
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_approved',
      summary: `Resized & authorised ${existing.id} (${existing.sku}): ${beforeSnap.casesAcross}×${beforeSnap.casesDeep}×${beforeSnap.layers}L (${beforeSnap.totalCases}c) → ${nextDims.casesAcross}×${nextDims.casesDeep}×${nextDims.layers}L (${nextDims.totalCases}c)`,
      actor_name: attr.actorName,
      actor_role: 'senior_manager',
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  } else {
    batch.set(doc(db, 'stacks', existing.id), {
      ...afterSnap,
      status: 'pending',
      pendingAction: 'resize',
      approvedSnapshot: preservedApproved,
      updatedAt: nowIso,
      updatedBy: attr.actorName,
      approvedAt: existing.approvedAt ?? '',
      approvedBy: existing.approvedBy ?? '',
    } satisfies WarehouseStack);

    batch.set(doc(collection(db, 'approval_requests')), {
      stack_id: existing.id,
      action_type: 'resize',
      before_snapshot: beforeSnap,
      after_snapshot: afterSnap,
      submitted_by: attr.actorName,
      submitted_by_uid: attr.actorUid,
      performed_by_senior_uid: attr.performedBySeniorUid,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_uid: attr.onBehalfOfUid,
      on_behalf_of_name: attr.onBehalfOfName,
      submitted_at: nowIso,
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      rejection_reason: null,
    } satisfies Omit<ApprovalRequest, 'id'>);

    batch.set(doc(collection(db, 'audit_logs')), {
      event_type: 'stack_pending',
      summary: `Resized ${existing.id} (${existing.sku}): ${beforeSnap.casesAcross}×${beforeSnap.casesDeep}×${beforeSnap.layers}L → ${nextDims.casesAcross}×${nextDims.casesDeep}×${nextDims.layers}L (${nextDims.totalCases}c) — pending approval`,
      actor_name: attr.actorName,
      actor_role: attr.actorRole,
      performed_by_actual_name: actor.profile.name,
      performed_by_senior_name: attr.performedBySeniorName,
      on_behalf_of_name: attr.onBehalfOfName,
      stack_id: existing.id,
      timestamp: nowIso,
    } satisfies Omit<AuditLogEntry, 'id'>);
  }

  await batch.commit();
}

export async function resetFirestoreToDemoStacks(
  actor: UserProfile
): Promise<void> {
  const { db } = getFirebaseServices();
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  const [existingStacks, existingReqs] = await Promise.all([
    getDocs(collection(db, 'stacks')),
    getDocs(collection(db, 'approval_requests')),
  ]);

  for (const d of existingStacks.docs) {
    batch.delete(d.ref);
  }
  for (const r of existingReqs.docs) {
    if (r.data().status === 'pending') {
      batch.update(r.ref, {
        status: 'rejected',
        reviewed_by: actor.name,
        reviewed_at: nowIso,
        rejection_reason: 'Floor reset to demo stock',
      });
    }
  }

  for (const stack of DEMO_STACKS) {
    const snap = toStackSnapshot(stack);
    batch.set(doc(db, 'stacks', stack.id), {
      ...snap,
      status: 'approved',
      pendingAction: null,
      approvedSnapshot: snap,
      updatedAt: nowIso,
      updatedBy: actor.name,
      approvedAt: nowIso,
      approvedBy: actor.name,
    } satisfies WarehouseStack);
  }

  batch.set(doc(collection(db, 'audit_logs')), {
    event_type: 'seed',
    summary: 'Reset floor inventory to 29 demo stacks (2,009 cases)',
    actor_name: actor.name,
    actor_role: actor.role,
    timestamp: nowIso,
  } satisfies Omit<AuditLogEntry, 'id'>);

  await batch.commit();
}

export async function setApprovalRequestStatusNote(
  reqId: string,
  note: string
): Promise<void> {
  const { db } = getFirebaseServices();
  await updateDoc(doc(db, 'approval_requests', reqId), {
    rejection_reason: note,
  });
}
