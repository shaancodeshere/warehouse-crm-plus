export type BrandName =
  | 'Aquafina'
  | 'Pepsi'
  | '7up'
  | 'Mirinda'
  | 'Mountain Dew';

export type BottleSize = '2L' | '1L' | '750' | '500' | '250' | 'GLS';

export type UserRole =
  | 'floor_manager'
  | 'senior_manager'
  | 'operations_manager'
  | 'billing_manager';

export type NavPageId =
  | 'dashboard'
  | 'floor_map'
  | 'inbound_outbound'
  | 'damaged_pieces';

export type FloorMapViewMode = 'top' | 'side';
export type InboundOutboundTab = 'dock' | 'schedule';

export const ROLE_LABELS: Record<UserRole, string> = {
  floor_manager: 'Floor Manager',
  senior_manager: 'Senior Manager',
  operations_manager: 'Operations Manager',
  billing_manager: 'Billing Manager',
};

export type DamageReason =
  | 'Crushed / Dented'
  | 'Leaking / Seal Broken'
  | 'Broken Glass'
  | 'Label / Packaging Damaged'
  | 'Expired'
  | 'Other';

export const DAMAGE_REASONS: DamageReason[] = [
  'Crushed / Dented',
  'Leaking / Seal Broken',
  'Broken Glass',
  'Label / Packaging Damaged',
  'Expired',
  'Other',
];

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  canEasySwitch?: boolean;
  isOnline?: boolean;
  lastSeen?: string;
  accessCode?: string;
  createdAt?: string;
}

export interface ActorContext {
  profile: UserProfile;
  effectiveRole: UserRole;
  /** When Senior Manager is acting on behalf of a staff member via Easy Switch */
  onBehalfOf?: UserProfile | null;
}

export interface Point {
  x: number; // in inches (1 ft = 12 in)
  y: number; // in inches (1 ft = 12 in)
}

export interface ZoneDef {
  id: 'A' | 'B' | 'C' | 'D' | 'E';
  name: string;
  subtitle: string;
  polygonFt: [number, number][];
  polygonIn: Point[];
  areaSqFt: number;
  labelPosIn: Point;
}

export interface NonStockBlock {
  id: string;
  label: string;
  xFt: number;
  yFt: number;
  wFt: number;
  hFt: number;
  xIn: number;
  yIn: number;
  wIn: number;
  hIn: number;
}

export interface SkuDef {
  sku: string;
  displayName: string;
  brand: BrandName;
  size: BottleSize;
  hue: number;
  saturation: number;
  lightness: number;
  textColor: string;
  borderColor: string;
  /** Unrotated footprint width of 1 case in inches */
  caseWidthIn: number;
  /** Unrotated footprint depth of 1 case in inches */
  caseDepthIn: number;
  bottleGrid: string;
  bottlesPerCase: number;
  bottleDiaIn: number;
  sizeCategory: 'Big' | 'Medium' | 'Small';
  /** Default wholesale price per case in INR (₹) */
  unitPriceINR: number;
}

export type StackApprovalStatus = 'approved' | 'pending';
export type ApprovalActionType = 'add' | 'move' | 'dispatch' | 'resize' | 'delete';

export interface StackSnapshot {
  id: string;
  sku: string;
  xIn: number;
  yIn: number;
  zoneId?: ZoneDef['id'] | null;
  casesAcross: number;
  casesDeep: number;
  layers: number;
  maxLayers?: number;
  totalCases: number;
  currentCases?: number;
  rotated: boolean;
  receivedDate: string; // YYYY-MM-DD
  mfgDate: string;      // YYYY-MM-DD
  expiryDate: string;   // YYYY-MM-DD
  loadId?: string | null;
}

export interface WarehouseStack extends StackSnapshot {
  status?: StackApprovalStatus;
  pendingAction?: ApprovalActionType | null;
  approvedSnapshot?: StackSnapshot | null;
  updatedAt?: string;
  updatedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
}

export interface StackComputed extends WarehouseStack {
  widthIn: number;
  depthIn: number;
  zoneId: ZoneDef['id'] | null;
  casesPerLayer: number;
  fullLayers: number;
  looseCases: number;
  moveFirst: boolean;
  fifoRank: number; // 1 = MOVE FIRST for this SKU
  areaSqIn: number;
}

export interface GhostPlacement {
  mode: 'add' | 'move';
  editingStackId?: string;
  sku: string;
  xIn: number;
  yIn: number;
  casesAcross: number;
  casesDeep: number;
  layers: number;
  /** Optional explicit totalCases override (e.g. from truck load line item) */
  totalCasesOverride?: number | null;
  loadId?: string | null;
  loadLineIndex?: number | null;
  rotated: boolean;
  receivedDate: string;
  mfgDate: string;
  expiryDate: string;
  /** Whether the user has manually dragged/moved the ghost */
  manuallyPositioned: boolean;
}

export interface PlacementValidation {
  valid: boolean;
  zoneId: ZoneDef['id'] | null;
  inBounds: boolean;
  overlapsWith: string[];
  reason: string | null;
}

export interface ResizePreview {
  stackId: string;
  casesAcross: number;
  casesDeep: number;
  layers: number;
  totalCases: number;
  widthIn: number;
  depthIn: number;
  valid: boolean;
  zoneId: ZoneDef['id'] | null;
  reason: string | null;
}

export interface LoadLineItem {
  sku: string;
  casesReceived: number;
  damagedOrShortCases: number;
  placedOnMap?: boolean;
  placedStackId?: string | null;
}

export interface ReceivedLoad {
  id: string;
  supplier: string;
  poNumber: string;
  vehicleNumber: string;
  receivedDate: string; // YYYY-MM-DD
  receivedTime: string; // HH:mm
  receivedAt: string;   // ISO timestamp
  loggedBy: string;
  loggedByUid: string;
  performedBySeniorName?: string | null;
  onBehalfOfName?: string | null;
  lineItems: LoadLineItem[];
}

export interface OutboundDelivery {
  id: string;
  customerRef: string;
  vehicleNumber: string;
  dispatchedDate: string; // YYYY-MM-DD
  dispatchedTime: string; // HH:mm
  dispatchedAt: string;   // ISO timestamp
  sku: string;
  sourcePileId: string;
  casesDispatched: number;
  followedFifo: boolean;
  status: StackApprovalStatus;
  loggedBy: string;
  loggedByUid: string;
  performedBySeniorName?: string | null;
  onBehalfOfName?: string | null;
}

export interface DamagedPieceRecord {
  id: string;
  loadId: string;
  poNumber: string;
  supplier?: string;
  sku: string;
  damagedPieces: number;
  reason: DamageReason;
  notes: string;
  reportedBy: string;
  reportedByUid: string;
  reportedDate: string; // YYYY-MM-DD
  reportedAt: string;   // ISO timestamp
  performedBySeniorName?: string | null;
  onBehalfOfName?: string | null;
  /** Legacy optional field for any prior records */
  sourcePileId?: string;
}

export interface ApprovalRequest {
  id: string;
  stack_id: string;
  action_type: ApprovalActionType;
  before_snapshot: StackSnapshot | null;
  after_snapshot: StackSnapshot | null;
  submitted_by: string;
  submitted_by_uid?: string;
  performed_by_senior_uid?: string | null;
  performed_by_senior_name?: string | null;
  on_behalf_of_uid?: string | null;
  on_behalf_of_name?: string | null;
  submitted_at: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  rejection_reason?: string | null;
}

export interface AuditLogEntry {
  id: string;
  event_type:
    | 'seed'
    | 'stack_pending'
    | 'stack_approved'
    | 'stack_rejected'
    | 'load_received'
    | 'outbound_delivery'
    | 'damaged_pieces'
    | 'easy_switch';
  summary: string;
  actor_name: string;
  actor_role: UserRole | 'system';
  performed_by_actual_name?: string | null;
  performed_by_senior_name?: string | null;
  on_behalf_of_name?: string | null;
  stack_id?: string | null;
  load_id?: string | null;
  timestamp: string;
}
