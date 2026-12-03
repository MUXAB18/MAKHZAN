import {
  type CreateBusinessRequest,
  type CreateBuyerProfileRequest,
  type CreateSupplierProfileRequest,
  type InviteMemberRequest,
  type RegisterDocumentRequest,
  type UpdateBusinessRequest,
  type UpdateBuyerProfileRequest,
  type UpdateMemberRequest,
  type UpdateSupplierProfileRequest,
  BusinessMemberRole,
  BusinessStatus,
  BusinessType,
  DocumentStatus,
  DocumentType,
  MembershipStatus,
} from '@makhzan/shared';
import { z } from 'zod';
import {
  countryCodeSchema,
  decimalStringSchema,
  emailSchema,
  idSchema,
  phoneSchema,
} from './common';
import { emptyToUndefined, requiredText } from './form';
import { listQuerySchema, paginationQuerySchema } from './pagination';

const values = <T extends string>(map: Record<string, T>) => Object.values(map) as [T, ...T[]];

// ───────────────────────────── Shared field rules ─────────────────────────────

const text = (label: string, max: number) => requiredText(label, { max });
const url = z
  .string()
  .trim()
  .max(300)
  .pipe(z.url({ protocol: /^https?$/, error: 'Must be a valid http(s) URL' }));

/** Optional on create: `''`/`null` mean "not provided". */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyToUndefined, schema.optional());

/** Optional on update: `''`/`null` clear the stored value (returned as `null`), absence leaves it alone. */
const clearable = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? null : v), z.union([schema, z.null()]).optional());

const businessContactFields = {
  displayName: text('Display name', 200),
  city: text('City', 100),
  address: text('Address', 300),
  website: url,
  email: emailSchema,
  phone: phoneSchema,
  taxNumber: text('Tax number', 60),
  registrationNumber: text('Registration number', 60),
};

// ───────────────────────────── Business ─────────────────────────────

export const createBusinessSchema = z.object({
  legalName: text('Legal name', 200),
  businessType: z.enum(values(BusinessType), { error: 'Choose buyer, supplier or both' }),
  country: countryCodeSchema,
  displayName: optional(businessContactFields.displayName),
  city: optional(businessContactFields.city),
  address: optional(businessContactFields.address),
  website: optional(businessContactFields.website),
  email: optional(businessContactFields.email),
  phone: optional(businessContactFields.phone),
  taxNumber: optional(businessContactFields.taxNumber),
  registrationNumber: optional(businessContactFields.registrationNumber),
});
export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;

/**
 * Fields a business member may change. `businessType`, verification status and anything else are
 * deliberately absent (unknown keys are stripped, never applied).
 */
export const updateBusinessSchema = z
  .object({
    legalName: text('Legal name', 200).optional(),
    country: countryCodeSchema.optional(),
    displayName: clearable(businessContactFields.displayName),
    city: clearable(businessContactFields.city),
    address: clearable(businessContactFields.address),
    website: clearable(businessContactFields.website),
    email: clearable(businessContactFields.email),
    phone: clearable(businessContactFields.phone),
    taxNumber: clearable(businessContactFields.taxNumber),
    registrationNumber: clearable(businessContactFields.registrationNumber),
  })
  .refine(
    (v) => Object.values(v).some((x) => x !== undefined),
    'Provide at least one field to update',
  );
export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;

export const listBusinessesQuerySchema = listQuerySchema(
  ['createdAt', 'legalName'] as const,
  'createdAt',
).extend({
  businessType: z.enum(values(BusinessType)).optional(),
  verificationStatus: z.enum(values(BusinessStatus)).optional(),
});
export type ListBusinessesQuery = z.infer<typeof listBusinessesQuerySchema>;

export const businessIdParamSchema = z.object({ id: idSchema });
export const businessMemberParamSchema = z.object({ id: idSchema, memberId: idSchema });

// ───────────────────────────── Members ─────────────────────────────

export const inviteMemberSchema = z.object({
  email: emailSchema,
  role: z.enum(values(BusinessMemberRole)).default('MEMBER'),
});
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;

export const updateMemberSchema = z
  .object({
    role: z.enum(values(BusinessMemberRole)).optional(),
    /** Only ACTIVE <-> SUSPENDED can be set; INVITED is reached by inviting, ACTIVE by accepting. */
    membershipStatus: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  })
  .refine(
    (v) => v.role !== undefined || v.membershipStatus !== undefined,
    'Provide a role or membershipStatus',
  );
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

export const listMembersQuerySchema = paginationQuerySchema.extend({
  membershipStatus: z.enum(values(MembershipStatus)).optional(),
});
export type ListMembersQuery = z.infer<typeof listMembersQuerySchema>;

// ───────────────────────────── Profiles ─────────────────────────────

const stringList = (label: string, maxItems: number, maxLength = 80) =>
  z
    .array(text(label, maxLength))
    .max(maxItems, `At most ${maxItems} entries`)
    .transform((list) => [...new Set(list.map((v) => v.trim()))]);

const countryList = z
  .array(countryCodeSchema)
  .max(60, 'At most 60 countries')
  .transform((list) => [...new Set(list)]);

const tonnes = decimalStringSchema({ precision: 14, scale: 2 });

const buyerProfileFields = {
  preferredCommodities: stringList('Commodity', 30),
  destinationCountries: countryList,
  monthlyPurchaseVolume: tonnes,
  purchaseRequirements: text('Purchase requirements', 2000),
};

const supplierProfileFields = {
  exportExperienceYears: z.number().int().min(0).max(100),
  availableCommodities: stringList('Commodity', 50),
  monthlySupplyCapacity: tonnes,
  operatingMarkets: countryList,
  certifications: stringList('Certification', 30, 120),
};

/** Business contact fields a profile PATCH may update in the same transaction. */
const businessPatch = updateBusinessSchema.optional();

export const createBuyerProfileSchema = z.object({
  businessId: idSchema,
  preferredCommodities: buyerProfileFields.preferredCommodities.default([]),
  destinationCountries: buyerProfileFields.destinationCountries.default([]),
  monthlyPurchaseVolume: optional(buyerProfileFields.monthlyPurchaseVolume),
  purchaseRequirements: optional(buyerProfileFields.purchaseRequirements),
});
export type CreateBuyerProfileInput = z.infer<typeof createBuyerProfileSchema>;

export const updateBuyerProfileSchema = z
  .object({
    businessId: idSchema.optional(),
    preferredCommodities: buyerProfileFields.preferredCommodities.optional(),
    destinationCountries: buyerProfileFields.destinationCountries.optional(),
    monthlyPurchaseVolume: clearable(buyerProfileFields.monthlyPurchaseVolume),
    purchaseRequirements: clearable(buyerProfileFields.purchaseRequirements),
    business: businessPatch,
  })
  .refine(
    (v) => Object.entries(v).some(([k, x]) => k !== 'businessId' && x !== undefined),
    'Provide at least one field to update',
  );
export type UpdateBuyerProfileInput = z.infer<typeof updateBuyerProfileSchema>;

export const createSupplierProfileSchema = z.object({
  businessId: idSchema,
  exportExperienceYears: optional(supplierProfileFields.exportExperienceYears),
  availableCommodities: supplierProfileFields.availableCommodities.default([]),
  monthlySupplyCapacity: optional(supplierProfileFields.monthlySupplyCapacity),
  operatingMarkets: supplierProfileFields.operatingMarkets.default([]),
  certifications: supplierProfileFields.certifications.default([]),
});
export type CreateSupplierProfileInput = z.infer<typeof createSupplierProfileSchema>;

export const updateSupplierProfileSchema = z
  .object({
    businessId: idSchema.optional(),
    exportExperienceYears: clearable(supplierProfileFields.exportExperienceYears),
    availableCommodities: supplierProfileFields.availableCommodities.optional(),
    monthlySupplyCapacity: clearable(supplierProfileFields.monthlySupplyCapacity),
    operatingMarkets: supplierProfileFields.operatingMarkets.optional(),
    certifications: supplierProfileFields.certifications.optional(),
    business: businessPatch,
  })
  .refine(
    (v) => Object.entries(v).some(([k, x]) => k !== 'businessId' && x !== undefined),
    'Provide at least one field to update',
  );
export type UpdateSupplierProfileInput = z.infer<typeof updateSupplierProfileSchema>;

/** `GET /buyers/profile?businessId=` (businessId optional when the caller has exactly one). */
export const profileQuerySchema = z.object({ businessId: idSchema.optional() });
export type ProfileQuery = z.infer<typeof profileQuerySchema>;

// ───────────────────────────── Documents & verification ─────────────────────────────

export const ALLOWED_DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;

/** A file name only: no path separators, no control characters. */
const fileNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine(
    (v) => !/[\\/]/.test(v) && ![...v].some((c) => c.charCodeAt(0) < 32) && v !== '.' && v !== '..',
    'Invalid file name',
  );

/**
 * Registers the METADATA of a document. The storage key is generated by the server (never taken
 * from the client), and the file itself will be uploaded through the storage provider in a later phase.
 */
export const registerDocumentSchema = z.object({
  documentType: z.enum(values(DocumentType)),
  fileName: fileNameSchema,
  mimeType: z.enum(ALLOWED_DOCUMENT_MIME_TYPES),
  sizeBytes: z.number().int().min(1).max(MAX_DOCUMENT_BYTES),
  issuedAt: optional(z.coerce.date()),
  expiresAt: optional(z.coerce.date()),
});
export type RegisterDocumentInput = z.infer<typeof registerDocumentSchema>;

export const listDocumentsQuerySchema = paginationQuerySchema.extend({
  verificationStatus: z.enum(values(DocumentStatus)).optional(),
});
export type ListDocumentsQuery = z.infer<typeof listDocumentsQuerySchema>;

export const reviewReasonSchema = z.object({
  reason: requiredText('Reason', { min: 5, max: 1000 }),
});
export type ReviewReasonInput = z.infer<typeof reviewReasonSchema>;

export const verificationQueueQuerySchema = listQuerySchema(
  ['submittedAt', 'legalName'] as const,
  'submittedAt',
).extend({
  verificationStatus: z.enum(values(BusinessStatus)).optional(),
});
export type VerificationQueueQuery = z.infer<typeof verificationQueueQuerySchema>;

// ───────────────────────────── Drift guards ─────────────────────────────
// What clients send (the plain request types in @makhzan/shared) must always be accepted by the
// schemas. If a schema stops accepting one of them, this stops compiling.
type Accepts<Schema extends z.ZodType, Request extends z.input<Schema>> = Request;
export type _RequestsMatchSchemas = [
  Accepts<typeof createBusinessSchema, CreateBusinessRequest>,
  Accepts<typeof updateBusinessSchema, UpdateBusinessRequest>,
  Accepts<typeof inviteMemberSchema, InviteMemberRequest>,
  Accepts<typeof updateMemberSchema, UpdateMemberRequest>,
  Accepts<typeof createBuyerProfileSchema, CreateBuyerProfileRequest>,
  Accepts<typeof updateBuyerProfileSchema, UpdateBuyerProfileRequest>,
  Accepts<typeof createSupplierProfileSchema, CreateSupplierProfileRequest>,
  Accepts<typeof updateSupplierProfileSchema, UpdateSupplierProfileRequest>,
  Accepts<typeof registerDocumentSchema, RegisterDocumentRequest>,
];
