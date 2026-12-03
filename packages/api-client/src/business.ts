import type {
  BusinessDetail,
  CreateBusinessRequest,
  CreateBuyerProfileRequest,
  CreateSupplierProfileRequest,
  InviteMemberRequest,
  RegisterDocumentRequest,
  UpdateBusinessRequest,
  UpdateBuyerProfileRequest,
  UpdateMemberRequest,
  UpdateSupplierProfileRequest,
  BusinessDocumentView,
  BusinessMemberView,
  BusinessStatus,
  BusinessSummary,
  BusinessType,
  BuyerProfileResponse,
  DocumentStatus,
  MembershipStatus,
  MessageResult,
  Page,
  SupplierProfileResponse,
  VerificationQueueItem,
  VerificationState,
} from '@makhzan/shared';
import type { ApiClient } from './client';
import type { ListParams } from './dashboard';
import type { RequestOptions } from './types';

/**
 * Request bodies are the plain types from `@makhzan/shared`; validate forms with the matching Zod
 * schema from `@makhzan/validators` (e.g. `createBusinessSchema`) before calling.
 */

export class BusinessesApi {
  constructor(private readonly client: ApiClient) {}

  create(input: CreateBusinessRequest, options?: RequestOptions) {
    return this.client.post<BusinessDetail>('/businesses', input, options);
  }
  /** Only businesses the caller belongs to. */
  list(
    params: ListParams & { businessType?: BusinessType; verificationStatus?: BusinessStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<BusinessSummary>> {
    return this.client.getPage('/businesses', {
      ...options,
      query: { ...params, ...options?.query },
    });
  }
  /**
   * `getBusinessMemberships()`: every business the caller belongs to, accepted or still invited
   * (`myRole` / `myMembershipStatus` describe the caller). Feed it to `resolveDestination`.
   */
  async memberships(options?: RequestOptions): Promise<BusinessSummary[]> {
    const page = await this.list({ pageSize: 100, sortOrder: 'asc' }, options);
    return page.items;
  }
  get(id: string, options?: RequestOptions) {
    return this.client.get<BusinessDetail>(`/businesses/${id}`, options);
  }
  update(id: string, input: UpdateBusinessRequest, options?: RequestOptions) {
    return this.client.patch<BusinessDetail>(`/businesses/${id}`, input, options);
  }

  // Members
  members(
    id: string,
    params: Pick<ListParams, 'page' | 'pageSize'> & { membershipStatus?: MembershipStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<BusinessMemberView>> {
    return this.client.getPage(`/businesses/${id}/members`, {
      ...options,
      query: { ...params, ...options?.query },
    });
  }
  inviteMember(id: string, input: InviteMemberRequest, options?: RequestOptions) {
    return this.client.post<BusinessMemberView>(`/businesses/${id}/members/invite`, input, options);
  }
  acceptInvitation(id: string, options?: RequestOptions) {
    return this.client.post<BusinessMemberView>(
      `/businesses/${id}/members/accept`,
      undefined,
      options,
    );
  }
  updateMember(id: string, memberId: string, input: UpdateMemberRequest, options?: RequestOptions) {
    return this.client.patch<BusinessMemberView>(
      `/businesses/${id}/members/${memberId}`,
      input,
      options,
    );
  }
  /** Removes a member, cancels an invitation, or leaves/declines when `memberId` is your own. */
  removeMember(id: string, memberId: string, options?: RequestOptions) {
    return this.client.delete<MessageResult>(`/businesses/${id}/members/${memberId}`, options);
  }

  // Documents and verification (owner/admin side)
  registerDocument(id: string, input: RegisterDocumentRequest, options?: RequestOptions) {
    return this.client.post<BusinessDocumentView>(`/businesses/${id}/documents`, input, options);
  }
  documents(
    id: string,
    params: Pick<ListParams, 'page' | 'pageSize'> & { verificationStatus?: DocumentStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<BusinessDocumentView>> {
    return this.client.getPage(`/businesses/${id}/documents`, {
      ...options,
      query: { ...params, ...options?.query },
    });
  }
  verification(id: string, options?: RequestOptions) {
    return this.client.get<VerificationState>(`/businesses/${id}/verification`, options);
  }
  submitForVerification(id: string, options?: RequestOptions) {
    return this.client.post<VerificationState>(
      `/businesses/${id}/verification/submit`,
      undefined,
      options,
    );
  }
}

/** `/buyers/profile`. Pass `businessId` when you belong to several buyer businesses. */
export class BuyersApi {
  constructor(private readonly client: ApiClient) {}

  create(input: CreateBuyerProfileRequest, options?: RequestOptions) {
    return this.client.post<BuyerProfileResponse>('/buyers/profile', input, options);
  }
  get(businessId?: string, options?: RequestOptions) {
    return this.client.get<BuyerProfileResponse>('/buyers/profile', {
      ...options,
      query: { businessId, ...options?.query },
    });
  }
  update(input: UpdateBuyerProfileRequest, options?: RequestOptions) {
    return this.client.patch<BuyerProfileResponse>('/buyers/profile', input, options);
  }
}

/** `/suppliers/profile`. Pass `businessId` when you belong to several supplier businesses. */
export class SuppliersApi {
  constructor(private readonly client: ApiClient) {}

  create(input: CreateSupplierProfileRequest, options?: RequestOptions) {
    return this.client.post<SupplierProfileResponse>('/suppliers/profile', input, options);
  }
  get(businessId?: string, options?: RequestOptions) {
    return this.client.get<SupplierProfileResponse>('/suppliers/profile', {
      ...options,
      query: { businessId, ...options?.query },
    });
  }
  update(input: UpdateSupplierProfileRequest, options?: RequestOptions) {
    return this.client.patch<SupplierProfileResponse>('/suppliers/profile', input, options);
  }
}

/** Platform administrators only (`business:verify` / `document:review` permissions). */
export class VerificationAdminApi {
  constructor(private readonly client: ApiClient) {}

  queue(
    params: ListParams & { verificationStatus?: BusinessStatus } = {},
    options?: RequestOptions,
  ): Promise<Page<VerificationQueueItem>> {
    return this.client.getPage('/admin/verification/queue', {
      ...options,
      query: { ...params, ...options?.query },
    });
  }
  startReview(businessId: string, options?: RequestOptions) {
    return this.client.post<VerificationState>(
      `/admin/verification/businesses/${businessId}/start-review`,
      undefined,
      options,
    );
  }
  approve(businessId: string, options?: RequestOptions) {
    return this.client.post<VerificationState>(
      `/admin/verification/businesses/${businessId}/approve`,
      undefined,
      options,
    );
  }
  reject(businessId: string, reason: string, options?: RequestOptions) {
    return this.client.post<VerificationState>(
      `/admin/verification/businesses/${businessId}/reject`,
      { reason },
      options,
    );
  }
  suspend(businessId: string, reason: string, options?: RequestOptions) {
    return this.client.post<VerificationState>(
      `/admin/verification/businesses/${businessId}/suspend`,
      { reason },
      options,
    );
  }
  approveDocument(documentId: string, options?: RequestOptions) {
    return this.client.post<BusinessDocumentView>(
      `/admin/verification/documents/${documentId}/approve`,
      undefined,
      options,
    );
  }
  rejectDocument(documentId: string, reason: string, options?: RequestOptions) {
    return this.client.post<BusinessDocumentView>(
      `/admin/verification/documents/${documentId}/reject`,
      { reason },
      options,
    );
  }
}
