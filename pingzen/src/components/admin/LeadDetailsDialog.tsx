import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getAuth } from 'firebase/auth';
import { Bell, ExternalLink, FileText, Mail, MessageSquare, Plus, Send, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  IconButton,
  Input,
  NativeSelect,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@/components/ui';
import {
  DynamicLeadDetailsSections,
  DynamicLeadFields,
  EmptyState,
  FileUploader,
  FormActions,
  FormField,
  FormSection,
  StatusBadge,
} from '@/components/shared';
import { useAgent } from '@/hooks/useAgent';
import { useBrandIndustryConfig } from '@/hooks/useBrandIndustryConfig';
import { useToast } from '@/hooks/useToast';
import {
  EMAIL_TEMPLATES,
  getResolvedEmailSmtpSettingsAsync,
  renderLeadEmailTemplate,
  sendLeadEmailAsync,
  type EmailSmtpSettings,
  type EmailTemplateKey,
} from '@/lib/email';
import {
  buildLeadIndustryStoragePayload,
  extractLeadDynamicValues,
  getLeadPrimaryOfferingDisplay,
  getLeadPrimaryValueNumber,
  validateDynamicLeadFields,
} from '@/lib/industryConfig';
import {
  addDocumentToLeadAsync,
  assignLeadsToAgentAsync,
  getLeadOriginMeta,
  uploadLeadDocument,
  type AgentAssignmentTarget,
} from '@/lib/leads';
import { createNotificationAsync, resolveLeadRecipientAgent } from '@/lib/notifications';
import type {
  ExistingLoanItem,
  Lead,
  LeadComment,
  LeadCommentType,
  LeadDocument,
  LeadEmailEntry,
  PipelineEntry,
} from '@/lib/storage';

export { StatusBadge };

type LeadDialogTab = 'update' | 'comments' | 'email' | 'pipeline' | 'details' | 'documents' | 'edit';

interface LeadDetailsDialogProps {
  lead: Lead;
  agents?: Array<AgentAssignmentTarget & { role?: string; status?: string }>;
  onClose: () => void;
  onUpdate: (lead: Lead) => void | Promise<void>;
  hideDetailsTab?: boolean;
  defaultTab?: LeadDialogTab;
}

const COMMENT_TYPE_META: Record<
  LeadCommentType,
  { label: string; shortLabel: string; badgeVariant: 'warning' | 'info' | 'neutral' }
> = {
  follow_up: {
    label: 'Follow-Up Required',
    shortLabel: 'Follow-Up',
    badgeVariant: 'warning',
  },
  update_details: {
    label: 'Update Lead Details',
    shortLabel: 'Update Details',
    badgeVariant: 'info',
  },
  general: {
    label: 'General Note',
    shortLabel: 'Note',
    badgeVariant: 'neutral',
  },
};

const QUICK_COMMENT_SUGGESTIONS: Array<{ type: LeadCommentType; text: string }> = [
  { type: 'follow_up', text: 'Please follow up with the customer today and update call status.' },
  { type: 'update_details', text: 'Please update complete KYC, income, and loan amount details.' },
  { type: 'update_details', text: 'Verify customer phone number and upload required documents.' },
];

function parseExistingLoans(val: unknown): ExistingLoanItem[] {
  if (Array.isArray(val)) return val as ExistingLoanItem[];
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val) as unknown;
      if (Array.isArray(parsed)) return parsed as ExistingLoanItem[];
    } catch {
      return [{ bank: 'Unknown', amount: val, emi: '-' }];
    }
  }
  return [];
}

function formatAmount(l: Lead): string {
  const val = l.data?.loanAmount ?? l.data?.amount;
  if (val !== undefined && val !== null && val !== '') {
    const num = Number(val);
    if (!Number.isNaN(num)) return `₹${num.toLocaleString('en-IN')}`;
  }
  return '-';
}

const EMPTY_AGENTS: Array<AgentAssignmentTarget & { role?: string; status?: string }> = [];

function toArraySafe<T>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[];
  if (val && typeof val === 'object') return Object.values(val) as T[];
  return [];
}

function isSameRecipient(
  a: { id: string; name: string; agentId?: string } | null,
  b: { id: string; name: string; agentId?: string } | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.id === b.id && a.name === b.name && a.agentId === b.agentId;
}

export const LeadDetailsDialog = ({
  lead,
  agents = EMPTY_AGENTS,
  onClose,
  onUpdate,
  hideDetailsTab = false,
  defaultTab = 'update',
}: LeadDetailsDialogProps) => {
  const toast = useToast();
  const { currentAgent, isSuperAdmin, isAdmin, isManager, accessibleModules } = useAgent();
  const { brand, config, hasBrandCategory, primaryValueField } = useBrandIndustryConfig({
    brandId: lead.brandId || lead.data?.brandId,
    fallbackCategoryId: lead.data?.industryCategory,
  });
  const effectiveDynamicConfig =
    hasBrandCategory || Boolean(lead.data?.industryCategory) ? config : null;
  const [currentStatus, setCurrentStatus] = useState(lead.data?.status || 'New');
  const [selectedAssigneeId, setSelectedAssigneeId] = useState(
    lead.assignedTo || lead.data?.assignedTo || ''
  );
  const [assigning, setAssigning] = useState(false);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  const [followUpText, setFollowUpText] = useState('');
  const [followUpError, setFollowUpError] = useState('');
  const [followUpType, setFollowUpType] = useState<LeadCommentType>('follow_up');
  const [postingComment, setPostingComment] = useState(false);
  const [resolvedRecipient, setResolvedRecipient] = useState<{
    id: string;
    name: string;
    agentId?: string;
  } | null>(null);
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Outbound email state
  const [smtpConfig, setSmtpConfig] = useState<EmailSmtpSettings | null>(null);
  const [smtpSource, setSmtpSource] = useState<'agent' | 'brand' | 'global' | 'none'>('none');
  const [emailTemplate, setEmailTemplate] = useState<EmailTemplateKey>('welcome');
  const [emailTo, setEmailTo] = useState(String(lead.data?.email || ''));
  const [emailCc, setEmailCc] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailError, setEmailError] = useState('');

  const [newLoan, setNewLoan] = useState<ExistingLoanItem>({ bank: '', amount: '', emi: '' });
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});

  const buildFormFromLead = (l: Lead) => ({
    fullName: String(l.data?.fullName || l.data?.name || ''),
    email: String(l.data?.email || ''),
    mobile: String(l.data?.mobile || ''),
    loanType: String(l.data?.loanType || ''),
    amount: String(l.data?.amount ?? l.data?.loanAmount ?? ''),
    reason: String(l.data?.reason || ''),
    source: String(l.data?.source || ''),
    employmentType: String(l.data?.employmentType || ''),
    monthlyIncome: String(l.data?.monthlyIncome ?? ''),
    existingLoans: parseExistingLoans(l.data?.existingLoans),
    accountHolder: String(l.data?.accountHolder || ''),
    accountNumber: String(l.data?.accountNumber || ''),
    ifsc: String(l.data?.ifsc || ''),
    bankName: String(l.data?.bankName || ''),
    address: String(l.data?.address || ''),
    country: String(l.data?.country || ''),
    city: String(l.data?.city || ''),
    state: String(l.data?.state || ''),
    zipCode: String(l.data?.zipCode || ''),
  });

  const [form, setForm] = useState(() => buildFormFromLead(lead));
  const [editSubcategory, setEditSubcategory] = useState(lead.data?.industrySubcategory || '');
  const [editCustomValues, setEditCustomValues] = useState<Record<string, string | string[]>>(() =>
    extractLeadDynamicValues(lead, effectiveDynamicConfig)
  );
  const [preservedCustomValues, setPreservedCustomValues] = useState<Record<string, string | string[]>>(
    () => extractLeadDynamicValues(lead, effectiveDynamicConfig)
  );

  useEffect(() => {
    setForm(buildFormFromLead(lead));
    if (lead.data?.status) setCurrentStatus(lead.data.status);
    setSelectedAssigneeId(lead.assignedTo || lead.data?.assignedTo || '');
    setEditSubcategory(lead.data?.industrySubcategory || '');
    const extracted = extractLeadDynamicValues(lead, effectiveDynamicConfig);
    setEditCustomValues(extracted);
    setPreservedCustomValues(extracted);
  }, [effectiveDynamicConfig, lead]);

  useEffect(() => {
    setActiveTab(defaultTab);
    setComment('');
    setCommentError('');
    setFollowUpText('');
    setFollowUpError('');
  }, [defaultTab, lead.id]);

  const directAssignedId = lead.assignedTo || lead.data?.assignedTo || '';
  const directAssignedAgentId = lead.assignedToAgentId || lead.data?.assignedToAgentId || '';
  const directAssignedName = lead.data?.assignedToName || lead.data?.assignedToEmail || '';
  const leadBrandScope = lead.brandId || lead.data?.brandId || '';

  useEffect(() => {
    let active = true;
    const matchedLocal = directAssignedId ? agents.find((a) => a.id === directAssignedId) : undefined;
    if (matchedLocal) {
      const next = {
        id: matchedLocal.id,
        name: matchedLocal.name,
        agentId: matchedLocal.agentId,
      };
      setResolvedRecipient((prev) => (isSameRecipient(prev, next) ? prev : next));
      return;
    }

    if (directAssignedId) {
      const next = {
        id: directAssignedId,
        name: String(directAssignedName || 'Assigned Agent'),
        agentId: directAssignedAgentId ? String(directAssignedAgentId) : undefined,
      };
      setResolvedRecipient((prev) => (isSameRecipient(prev, next) ? prev : next));
      return;
    }

    if (!directAssignedAgentId) {
      setResolvedRecipient((prev) => (prev === null ? prev : null));
      return;
    }

    void resolveLeadRecipientAgent(lead).then((target) => {
      if (!active) return;
      setResolvedRecipient((prev) => (isSameRecipient(prev, target) ? prev : target));
    });
    return () => {
      active = false;
    };
  }, [
    agents,
    directAssignedAgentId,
    directAssignedId,
    directAssignedName,
    lead,
    leadBrandScope,
  ]);

  const handleAssignmentChange = async () => {
    setAssigning(true);
    try {
      const target = selectedAssigneeId
        ? agents.find((a) => a.id === selectedAssigneeId) || null
        : null;
      await assignLeadsToAgentAsync([lead.id], target, {
        role: isManager ? 'manager' : isSuperAdmin ? 'superadmin' : 'admin',
        name: senderDisplayName,
        email: currentAgent?.email || getAuth().currentUser?.email || undefined,
      });
      toast.success(
        target ? `Lead assigned to ${target.name}` : 'Lead moved to unassigned pool'
      );
    } catch (err) {
      toast.error('Assignment failed', err instanceof Error ? err.message : undefined);
    } finally {
      setAssigning(false);
    }
  };

  const leadName = lead.data?.fullName || lead.data?.name || 'N/A';
  const leadSource = lead.data?.source || 'Website Leads';
  const canTriggerAgentNotification = isSuperAdmin || isAdmin || isManager;
  const senderDisplayName =
    currentAgent?.name || getAuth().currentUser?.displayName || getAuth().currentUser?.email || 'Manager';
  const senderRoleLabel = isSuperAdmin ? 'SuperAdmin' : currentAgent?.role || 'Admin';
  const leadComments = toArraySafe<LeadComment>(lead.data?.comments);
  const leadEmailHistory = toArraySafe<LeadEmailEntry>(lead.data?.emailHistory);
  const leadPipeline = toArraySafe<PipelineEntry>(lead.data?.pipeline);
  const leadDocuments = toArraySafe<LeadDocument>(lead.data?.documents);

  const canConfigureSmtp = isSuperAdmin || accessibleModules.includes('email_smtp');
  const offeringLabelForEmail = getLeadPrimaryOfferingDisplay(lead, effectiveDynamicConfig).label;
  const brandNameForEmail =
    brand?.name || lead.brandName || lead.data?.brandName || currentAgent?.brandName || 'Our Team';

  useEffect(() => {
    let active = true;
    void getResolvedEmailSmtpSettingsAsync(
      leadBrandScope || undefined,
      currentAgent?.id
    ).then(({ settings, source }) => {
      if (active) {
        setSmtpConfig(settings);
        setSmtpSource(source);
      }
    });
    return () => {
      active = false;
    };
  }, [currentAgent?.id, leadBrandScope]);

  useEffect(() => {
    setEmailTo(String(lead.data?.email || ''));
    setEmailCc('');
    setEmailError('');
    const initial = renderLeadEmailTemplate('welcome', {
      leadName: String(leadName),
      brandName: brandNameForEmail,
      offeringLabel: offeringLabelForEmail,
      senderName: senderDisplayName,
      status: lead.data?.status,
    });
    setEmailTemplate('welcome');
    setEmailSubject(initial.subject);
    setEmailBody(initial.body);
  }, [lead.id, lead.data?.email, lead.data?.status, leadName, brandNameForEmail, offeringLabelForEmail, senderDisplayName]);

  const handleApplyEmailTemplate = (key: EmailTemplateKey) => {
    setEmailTemplate(key);
    const tpl = renderLeadEmailTemplate(key, {
      leadName: String(leadName),
      brandName: brandNameForEmail,
      offeringLabel: offeringLabelForEmail,
      senderName: senderDisplayName,
      status: lead.data?.status,
    });
    setEmailSubject(tpl.subject);
    setEmailBody(tpl.body);
  };

  const handleSendLeadEmail = async () => {
    if (!emailTo.trim()) {
      setEmailError('Recipient email address is required.');
      return;
    }
    if (!emailSubject.trim() || !emailBody.trim()) {
      setEmailError('Subject and message body are required.');
      return;
    }
    setEmailError('');
    setSendingEmail(true);
    try {
      const currentUserEmail =
        currentAgent?.email || getAuth().currentUser?.email || 'Admin';
      const result = await sendLeadEmailAsync({
        leadId: lead.id,
        leadName: String(leadName),
        to: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        subject: emailSubject.trim(),
        body: emailBody.trim(),
        brandId: leadBrandScope || undefined,
        brandName: brandNameForEmail,
        senderAgentId: currentAgent?.id,
        senderName: senderDisplayName,
        senderEmail: currentUserEmail,
        senderRole: senderRoleLabel,
      });

      if (result.status === 'failed') {
        toast.error('Email delivery failed', result.message);
        return;
      }

      const updated: Lead = {
        ...lead,
        data: {
          ...lead.data,
          emailHistory: [...leadEmailHistory, result.entry],
          updatedBy: currentUserEmail,
          lastUpdated: result.entry.sentAt,
          pipeline: [
            ...leadPipeline,
            {
              status: lead.data?.status || 'New',
              date: result.entry.sentAt,
              comment: `[Email ${result.status === 'sent' ? 'Sent' : 'Queued'}] To ${result.entry.to}: ${result.entry.subject}`,
              updatedBy: currentUserEmail,
            },
          ],
        },
      };
      await onUpdate(updated);
      toast.success(
        result.status === 'sent' ? 'Email sent to lead' : 'Email queued & logged',
        result.message
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send email';
      setEmailError(msg);
      toast.error('Unable to send email', msg);
    } finally {
      setSendingEmail(false);
    }
  };

  const notifyAssignedAgent = async (params: {
    commentType: LeadCommentType;
    message: string;
    targetLead?: Lead;
  }) => {
    const recipient =
      selectedAssigneeId && agents.length > 0
        ? agents.find((a) => a.id === selectedAssigneeId) || resolvedRecipient
        : resolvedRecipient;

    if (!recipient?.id) return null;
    if (currentAgent?.id && recipient.id === currentAgent.id) return null;

    const notifType =
      params.commentType === 'follow_up'
        ? 'follow_up'
        : params.commentType === 'update_details'
          ? 'update_request'
          : 'lead_comment';

    const titlePrefix =
      params.commentType === 'follow_up'
        ? 'Follow-Up Required'
        : params.commentType === 'update_details'
          ? 'Lead Update Requested'
          : 'New Manager Comment';

    await createNotificationAsync({
      recipientId: recipient.id,
      brandId: (params.targetLead || lead).brandId || (params.targetLead || lead).data?.brandId,
      type: notifType,
      commentType: params.commentType,
      title: `${titlePrefix}: ${leadName}`,
      message: params.message,
      leadId: lead.id,
      leadName: String(leadName),
      senderId: currentAgent?.id || getAuth().currentUser?.uid,
      senderName: senderDisplayName,
      senderRole: senderRoleLabel,
      senderEmail: currentAgent?.email || getAuth().currentUser?.email || undefined,
    });

    return recipient;
  };

  const handleStatusUpdate = async () => {
    if (!comment.trim()) {
      setCommentError('Please add a comment describing this status update.');
      return;
    }
    setCommentError('');
    setSubmitting(true);
    try {
      const currentUser = getAuth().currentUser?.email || 'Unknown User';
      const trimmedComment = comment.trim();
      const updated: Lead = {
        ...lead,
        data: {
          ...lead.data,
          status: currentStatus,
          updatedBy: currentUser,
          lastUpdated: new Date().toISOString(),
          pipeline: [
            ...(lead.data?.pipeline || []),
            {
              status: currentStatus,
              date: new Date().toISOString(),
              comment: trimmedComment,
              updatedBy: currentUser,
            },
          ],
        },
      };
      await onUpdate(updated);
      if (canTriggerAgentNotification) {
        const notified = await notifyAssignedAgent({
          commentType: 'general',
          message: `[Status: ${currentStatus}] ${trimmedComment}`,
          targetLead: updated,
        });
        if (notified) {
          toast.info(`Notification sent to ${notified.name}`);
        }
      }
      setComment('');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePostFollowUpComment = async () => {
    const trimmed = followUpText.trim();
    if (!trimmed) {
      setFollowUpError('Please enter a comment or follow-up instruction.');
      return;
    }

    setFollowUpError('');
    setPostingComment(true);
    try {
      const now = new Date().toISOString();
      const currentUserEmail = currentAgent?.email || getAuth().currentUser?.email || 'Unknown User';
      const recipientForBadge =
        resolvedRecipient && (!currentAgent?.id || resolvedRecipient.id !== currentAgent.id)
          ? resolvedRecipient
          : null;

      const newComment: LeadComment = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        commentType: followUpType,
        message: trimmed,
        createdAt: now,
        authorId: currentAgent?.id || getAuth().currentUser?.uid,
        authorName: senderDisplayName,
        authorRole: senderRoleLabel,
        authorEmail: currentUserEmail,
        ...(recipientForBadge && canTriggerAgentNotification
          ? {
              notifiedAgentId: recipientForBadge.id,
              notifiedAgentName: recipientForBadge.name,
            }
          : {}),
      };

      const commentTag = COMMENT_TYPE_META[followUpType].shortLabel;
      const updated: Lead = {
        ...lead,
        data: {
          ...lead.data,
          updatedBy: currentUserEmail,
          lastUpdated: now,
          comments: [...leadComments, newComment],
          pipeline: [
            ...(lead.data?.pipeline || []),
            {
              status: lead.data?.status || 'New',
              date: now,
              comment: `[${commentTag}] ${trimmed}`,
              updatedBy: currentUserEmail,
            },
          ],
        },
      };

      await onUpdate(updated);

      if (canTriggerAgentNotification) {
        const notified = await notifyAssignedAgent({
          commentType: followUpType,
          message: trimmed,
          targetLead: updated,
        });
        if (notified) {
          toast.success(`Comment added & notification sent to ${notified.name}`);
        } else {
          toast.success('Comment added to lead');
        }
      } else {
        toast.success('Comment added to lead');
      }

      setFollowUpText('');
    } catch (err) {
      console.error('Failed to post lead comment:', err);
      toast.error('Failed to post comment');
    } finally {
      setPostingComment(false);
    }
  };

  const handleSaveEdit = async () => {
    const errors: Record<string, string> = {};
    if (!form.fullName.trim()) errors.fullName = 'Full name is required';
    if (!form.email.trim()) errors.email = 'Email is required';
    if (!form.mobile.trim()) errors.mobile = 'Phone number is required';
    if (effectiveDynamicConfig) {
      Object.assign(
        errors,
        validateDynamicLeadFields({
          config: effectiveDynamicConfig,
          subcategory: editSubcategory,
          values: editCustomValues,
          preservedValues: preservedCustomValues,
        })
      );
    }
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const currentUser = getAuth().currentUser?.email || 'Unknown User';
      const dynamicPayload = buildLeadIndustryStoragePayload({
        config: effectiveDynamicConfig,
        subcategory: editSubcategory,
        customValues: editCustomValues,
      });

      const mergedData = Object.fromEntries(
        Object.entries({
          ...lead.data,
          fullName: form.fullName.trim(),
          name: form.fullName.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          reason: form.reason,
          source: form.source,
          existingLoans: form.existingLoans,
          accountHolder: form.accountHolder,
          accountNumber: form.accountNumber,
          ifsc: form.ifsc,
          bankName: form.bankName,
          address: form.address,
          country: form.country,
          city: form.city,
          state: form.state,
          zipCode: form.zipCode,
          ...dynamicPayload,
          updatedBy: currentUser,
          lastUpdated: new Date().toISOString(),
        }).filter(([, val]) => val !== undefined)
      );

      const updated: Lead = {
        ...lead,
        data: mergedData,
      };
      await onUpdate(updated);
      setActiveTab(hideDetailsTab ? 'update' : 'details');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDocumentUpload = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadLeadDocument(lead.id, file);
      const savedDoc = await addDocumentToLeadAsync(lead.id, {
        name: file.name,
        url,
        type: file.type,
      });
      toast.success('Document uploaded', file.name);
      await onUpdate({
        ...lead,
        data: {
          ...lead.data,
          documents: [...(lead.data?.documents || []), savedDoc],
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      toast.error('Document upload failed', message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Drawer open={true} onOpenChange={(open) => !open && !submitting && !uploading && onClose()}>
      <DrawerContent side="right" preventDismiss={submitting || uploading} className="w-[min(96vw,48rem)] p-0">
        <DrawerHeader>
          <div className="flex items-center gap-2.5 flex-wrap">
            <DrawerTitle>{leadName}</DrawerTitle>
            <StatusBadge status={lead.data?.status || 'New'} />
            {(() => {
              const origin = getLeadOriginMeta(lead, currentAgent ?? undefined);
              return <Badge variant={origin.badgeVariant}>{origin.label}</Badge>;
            })()}
          </div>
          <DrawerDescription>
            {getLeadPrimaryOfferingDisplay(lead, effectiveDynamicConfig).label} • {leadSource} • Created{' '}
            {new Date(lead.timestamp).toLocaleDateString()}
          </DrawerDescription>
        </DrawerHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Quick Summary Strip */}
          <div className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-muted/30 p-4 sm:grid-cols-4 text-sm">
            <div>
              <span className="text-xs text-muted-foreground block">Email</span>
              <span className="font-medium text-foreground break-all">{lead.data?.email || '-'}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block">Phone</span>
              <span className="font-medium text-foreground">{lead.data?.mobile || '-'}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block">
                {primaryValueField?.label || 'Estimated Value'}
              </span>
              <span className="font-semibold text-foreground tabular-nums">
                {(() => {
                  const val = getLeadPrimaryValueNumber(lead, effectiveDynamicConfig);
                  return val !== null ? `₹${val.toLocaleString('en-IN')}` : formatAmount(lead);
                })()}
              </span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block">Updated By</span>
              <span className="font-medium text-foreground break-all">{lead.data?.updatedBy || '-'}</span>
            </div>
            <div>
              <span className="text-xs text-muted-foreground block">Assigned To</span>
              <span className="font-medium text-foreground">
                {lead.data?.assignedToName ||
                  agents.find((a) => a.id === (lead.assignedTo || lead.data?.assignedTo))?.name ||
                  lead.data?.assignedToEmail ||
                  'Unassigned'}
              </span>
            </div>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full justify-start overflow-x-auto h-auto flex-wrap sm:flex-nowrap">
              <TabsTrigger value="update">Update Status</TabsTrigger>
              <TabsTrigger value="comments">
                Comments ({leadComments.length})
              </TabsTrigger>
              <TabsTrigger value="email">
                Email ({leadEmailHistory.length})
              </TabsTrigger>
              <TabsTrigger value="pipeline">
                Pipeline ({leadPipeline.length})
              </TabsTrigger>
              {!hideDetailsTab && <TabsTrigger value="details">Details</TabsTrigger>}
              <TabsTrigger value="documents">
                Documents ({leadDocuments.length})
              </TabsTrigger>
              <TabsTrigger value="edit">Edit</TabsTrigger>
            </TabsList>

            <TabsContent value="update" className="pt-4 space-y-4">
              {!hideDetailsTab && agents.length > 0 && (
                <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                  <FormField
                    label="Assigned Agent"
                    htmlFor="lead-assignee-select"
                    description="Assign or reassign this lead to an active team member."
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <NativeSelect
                        id="lead-assignee-select"
                        value={selectedAssigneeId}
                        onChange={(e) => setSelectedAssigneeId(e.target.value)}
                        className="flex-1"
                      >
                        <option value="">Unassigned Pool</option>
                        {agents
                          .filter((a) => !a.status || a.status === 'active')
                          .map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.name} ({agent.agentId || agent.role || 'agent'})
                            </option>
                          ))}
                      </NativeSelect>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        loading={assigning}
                        onClick={() => void handleAssignmentChange()}
                      >
                        Save Assignee
                      </Button>
                    </div>
                  </FormField>
                </div>
              )}

              <FormField label="New Status" htmlFor="lead-status-select" required>
                <NativeSelect
                  id="lead-status-select"
                  value={currentStatus}
                  onChange={(e) => setCurrentStatus(e.target.value)}
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Qualified">Qualified</option>
                  <option value="Proposal">Proposal</option>
                  <option value="Negotiation">Negotiation</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </NativeSelect>
              </FormField>

              <FormField
                label="Pipeline Comment"
                htmlFor="lead-status-comment"
                required
                error={commentError}
              >
                <Textarea
                  id="lead-status-comment"
                  value={comment}
                  onChange={(e) => {
                    setComment(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  error={Boolean(commentError)}
                  rows={4}
                  placeholder="Add notes about this status transition..."
                />
              </FormField>

              <FormActions className="border-t-0 pt-0">
                <Button variant="outline" onClick={onClose} disabled={submitting}>
                  Close
                </Button>
                <Button onClick={() => void handleStatusUpdate()} loading={submitting}>
                  Save Status Update
                </Button>
              </FormActions>
            </TabsContent>

            <TabsContent value="comments" className="pt-4 space-y-5">
              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-medium text-foreground block">
                    Comment Category
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(Object.entries(COMMENT_TYPE_META) as Array<
                      [LeadCommentType, (typeof COMMENT_TYPE_META)[LeadCommentType]]
                    >).map(([key, meta]) => {
                      const active = followUpType === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setFollowUpType(key)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                          }`}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted-foreground block">
                    Quick templates:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_COMMENT_SUGGESTIONS.map((item) => (
                      <button
                        key={item.text}
                        type="button"
                        onClick={() => {
                          setFollowUpType(item.type);
                          setFollowUpText(item.text);
                          if (followUpError) setFollowUpError('');
                        }}
                        className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
                      >
                        {item.text}
                      </button>
                    ))}
                  </div>
                </div>

                <FormField
                  label="Follow-Up / Instruction Comment"
                  htmlFor="lead-followup-comment"
                  required
                  error={followUpError}
                >
                  <Textarea
                    id="lead-followup-comment"
                    value={followUpText}
                    onChange={(e) => {
                      setFollowUpText(e.target.value);
                      if (followUpError) setFollowUpError('');
                    }}
                    error={Boolean(followUpError)}
                    rows={3}
                    placeholder="Ask the agent to follow up, update customer KYC/income details, or clarify requirements..."
                  />
                </FormField>

                {canTriggerAgentNotification && (
                  <div className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs">
                    <Bell className="h-3.5 w-3.5 text-primary shrink-0" />
                    {resolvedRecipient &&
                    (!currentAgent?.id || resolvedRecipient.id !== currentAgent.id) ? (
                      <span className="text-foreground">
                        Real-time notification will be sent to{' '}
                        <strong>{resolvedRecipient.name}</strong>
                        {resolvedRecipient.agentId ? ` (${resolvedRecipient.agentId})` : ''}.
                      </span>
                    ) : (
                      <span className="text-muted-foreground">
                        Assign an agent to this lead to trigger an agent notification.
                      </span>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    loading={postingComment}
                    onClick={() => void handlePostFollowUpComment()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {canTriggerAgentNotification &&
                    resolvedRecipient &&
                    (!currentAgent?.id || resolvedRecipient.id !== currentAgent.id)
                      ? 'Post & Notify Agent'
                      : 'Post Comment'}
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Comment History ({leadComments.length})
                </h4>
                {leadComments.length === 0 ? (
                  <EmptyState
                    title="No comments yet"
                    description="Manager and admin follow-up instructions will appear here chronologically."
                  />
                ) : (
                  <div className="space-y-3">
                    {leadComments
                      .slice()
                      .reverse()
                      .map((entry) => {
                        const meta = COMMENT_TYPE_META[entry.commentType] || COMMENT_TYPE_META.general;
                        return (
                          <div
                            key={entry.id}
                            className="rounded-lg border border-border bg-card p-3.5 space-y-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <Badge variant={meta.badgeVariant}>{meta.shortLabel}</Badge>
                                <span className="text-xs font-semibold text-foreground">
                                  {entry.authorName}
                                </span>
                                {entry.authorRole && (
                                  <Badge variant="outline" className="text-[10px] capitalize">
                                    {entry.authorRole}
                                  </Badge>
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {new Date(entry.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap">{entry.message}</p>
                            {entry.notifiedAgentName && (
                              <p className="inline-flex items-center gap-1 text-[11px] text-primary">
                                <Bell className="h-3 w-3" />
                                Notified {entry.notifiedAgentName}
                              </p>
                            )}
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="email" className="pt-4 space-y-5">
              {(!smtpConfig || !smtpConfig.enabled || !smtpConfig.smtpHost.trim()) && (
                <div className="rounded-lg border border-warning/30 bg-warning-subtle/40 p-3.5 text-xs flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      SMTP Email Configuration Required
                    </p>
                    <p className="text-muted-foreground">
                      {!smtpConfig?.enabled
                        ? 'Outbound SMTP emailing is disabled for this brand. Enable and save SMTP credentials before sending emails.'
                        : 'SMTP Host and From Email must be configured first.'}
                    </p>
                  </div>
                  {canConfigureSmtp && (
                    <Button size="sm" variant="outline" asChild>
                      <Link to={isSuperAdmin ? `/superadmin/email?brandId=${leadBrandScope}` : '/email-settings'}>
                        Configure SMTP
                      </Link>
                    </Button>
                  )}
                </div>
              )}

              <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <FormField label="Email Template" htmlFor="lead-email-template">
                    <NativeSelect
                      id="lead-email-template"
                      value={emailTemplate}
                      onChange={(e) => handleApplyEmailTemplate(e.target.value as EmailTemplateKey)}
                    >
                      {EMAIL_TEMPLATES.map((tpl) => (
                        <option key={tpl.key} value={tpl.key}>
                          {tpl.label}
                        </option>
                      ))}
                    </NativeSelect>
                  </FormField>

                  <FormField
                    label="From Identity"
                    htmlFor="lead-email-from"
                    description={
                      smtpSource === 'agent'
                        ? 'Using dedicated Agent SMTP configuration'
                        : smtpSource === 'brand'
                          ? 'Using Brand Admin SMTP configuration'
                          : smtpSource === 'global'
                            ? 'Using Global fallback SMTP configuration'
                            : undefined
                    }
                  >
                    <Input
                      id="lead-email-from"
                      value={
                        smtpConfig?.fromEmail
                          ? `${smtpConfig.fromName || brandNameForEmail} <${smtpConfig.fromEmail}>`
                          : 'Not configured'
                      }
                      disabled
                    />
                  </FormField>

                  <FormField label="To" htmlFor="lead-email-to" required>
                    <Input
                      id="lead-email-to"
                      type="email"
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      placeholder="customer@example.com"
                    />
                  </FormField>

                  <FormField label="CC (Optional)" htmlFor="lead-email-cc">
                    <Input
                      id="lead-email-cc"
                      value={emailCc}
                      onChange={(e) => setEmailCc(e.target.value)}
                      placeholder="manager@company.com"
                    />
                  </FormField>
                </div>

                <FormField label="Subject" htmlFor="lead-email-subject" required>
                  <Input
                    id="lead-email-subject"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Email subject..."
                  />
                </FormField>

                <FormField
                  label="Message"
                  htmlFor="lead-email-body"
                  required
                  error={emailError}
                >
                  <Textarea
                    id="lead-email-body"
                    rows={6}
                    value={emailBody}
                    error={Boolean(emailError)}
                    onChange={(e) => {
                      setEmailBody(e.target.value);
                      if (emailError) setEmailError('');
                    }}
                  />
                </FormField>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {emailTo.trim() ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      asChild
                    >
                      <a
                        href={`mailto:${encodeURIComponent(emailTo.trim())}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Open in Mail App
                      </a>
                    </Button>
                  ) : (
                    <span />
                  )}

                  <Button
                    type="button"
                    size="sm"
                    loading={sendingEmail}
                    disabled={!smtpConfig?.enabled || !smtpConfig?.smtpHost.trim()}
                    onClick={() => void handleSendLeadEmail()}
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send Email
                  </Button>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5" />
                  Sent Email History ({leadEmailHistory.length})
                </h4>
                {leadEmailHistory.length === 0 ? (
                  <EmptyState
                    title="No emails sent yet"
                    description="Emails dispatched to this customer will appear here."
                  />
                ) : (
                  <div className="space-y-3">
                    {leadEmailHistory
                      .slice()
                      .reverse()
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-lg border border-border bg-card p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={
                                  entry.status === 'sent'
                                    ? 'success'
                                    : entry.status === 'failed'
                                      ? 'destructive'
                                      : 'info'
                                }
                                className="capitalize"
                              >
                                {entry.status}
                              </Badge>
                              <span className="text-xs font-semibold text-foreground">
                                {entry.subject}
                              </span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {new Date(entry.sentAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            To: {entry.to} {entry.cc ? `• CC: ${entry.cc}` : ''} • By {entry.sentByName}
                          </p>
                          <p className="text-sm text-foreground whitespace-pre-wrap">{entry.body}</p>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="pipeline" className="pt-4">
              {leadPipeline.length === 0 ? (
                <EmptyState
                  title="No pipeline history"
                  description="Status changes and comments will appear here chronologically."
                />
              ) : (
                <div className="space-y-4 border-l-2 border-border ml-2 pl-4">
                  {leadPipeline.map((item, idx) => (
                    <div key={idx} className="relative rounded-md border border-border bg-muted/20 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <StatusBadge status={item.status} />
                        <span className="text-xs text-muted-foreground">
                          {new Date(item.date).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm text-foreground">{item.comment}</p>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Updated by: {item.updatedBy || 'Unknown'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            {!hideDetailsTab && (
              <TabsContent value="details" className="pt-4 space-y-5">
                <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Common Information
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-muted-foreground block">Full Name</span>
                      <span className="font-medium">{lead.data?.fullName || lead.data?.name || '-'}</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">Email</span>
                      <span className="font-medium break-all">{lead.data?.email || '-'}</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">Mobile</span>
                      <span className="font-medium">{lead.data?.mobile || '-'}</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">Source</span>
                      <span className="font-medium">{lead.data?.source || '-'}</span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">City / State / Country / Zip</span>
                      <span className="font-medium">
                        {[lead.data?.city, lead.data?.state, lead.data?.country, lead.data?.zipCode]
                          .filter(Boolean)
                          .join(', ') || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground block">Street Address</span>
                      <span className="font-medium">{lead.data?.address || '-'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-xs text-muted-foreground block">Notes / Requirement Summary</span>
                      <span className="font-medium">{lead.data?.reason || '-'}</span>
                    </div>
                  </div>
                </div>

                <DynamicLeadDetailsSections
                  config={effectiveDynamicConfig}
                  subcategory={lead.data?.industrySubcategory}
                  customValues={extractLeadDynamicValues(lead, effectiveDynamicConfig)}
                />

                {(effectiveDynamicConfig?.categoryId === 'banking-finance' ||
                  (Array.isArray(lead.data?.existingLoans) && lead.data.existingLoans.length > 0) ||
                  Boolean(lead.data?.bankName || lead.data?.accountNumber || lead.data?.ifsc)) && (
                  <>
                    <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Existing Loans
                      </h4>
                      {Array.isArray(lead.data?.existingLoans) && lead.data.existingLoans.length > 0 ? (
                        <div className="divide-y divide-border rounded-md border border-border bg-card">
                          {lead.data.existingLoans.map((l, i) => (
                            <div key={i} className="flex items-center justify-between p-3 text-sm">
                              <div>
                                <p className="font-medium">{l.bank || 'Unknown Bank'}</p>
                                <p className="text-xs text-muted-foreground">EMI</p>
                              </div>
                              <div className="text-right tabular-nums">
                                <p className="font-medium">₹{l.amount}</p>
                                <p className="text-xs text-muted-foreground">{l.emi ? `₹${l.emi}/mo` : 'N/A'}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">No existing loans recorded.</p>
                      )}
                    </div>

                    <div className="rounded-lg border border-border bg-muted/20 p-4 space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Bank Details
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                        <div>
                          <span className="text-xs text-muted-foreground block">Bank Name</span>
                          <span className="font-medium">{lead.data?.bankName || '-'}</span>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground block">Account Holder</span>
                          <span className="font-medium">{lead.data?.accountHolder || '-'}</span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-xs text-muted-foreground block">Account No. / IFSC</span>
                          <span className="font-medium">
                            {lead.data?.accountNumber || '-'} {lead.data?.ifsc ? `(${lead.data.ifsc})` : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>
            )}

            <TabsContent value="documents" className="pt-4 space-y-4">
              <FileUploader
                label="Upload supporting document"
                hint="Files are stored securely in Firebase Storage"
                loading={uploading}
                onFileSelect={(file) => void handleDocumentUpload(file)}
              />

              {leadDocuments.length === 0 ? (
                <EmptyState
                  title="No documents uploaded"
                  description="Upload KYC, income proof, or bank statements above."
                />
              ) : (
                <div className="space-y-2">
                  {leadDocuments.map((doc, idx) => (
                    <div
                      key={doc.id || idx}
                      className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/20 p-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary/10 text-primary">
                          <FileText className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block truncate text-sm font-medium text-primary hover:underline"
                          >
                            {doc.name}
                          </a>
                          <p className="text-xs text-muted-foreground truncate">
                            {new Date(doc.uploadedAt).toLocaleString()} • {doc.uploadedBy || 'Unknown'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="edit" className="pt-4 space-y-5">
              <FormSection title="Common Information">
                <FormField label="Full Name" htmlFor="edit-fullName" required error={editErrors.fullName}>
                  <Input
                    id="edit-fullName"
                    value={form.fullName}
                    error={Boolean(editErrors.fullName)}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  />
                </FormField>
                <FormField label="Email" htmlFor="edit-email" required error={editErrors.email}>
                  <Input
                    id="edit-email"
                    type="email"
                    value={form.email}
                    error={Boolean(editErrors.email)}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                  />
                </FormField>
                <FormField label="Phone" htmlFor="edit-mobile" required error={editErrors.mobile}>
                  <Input
                    id="edit-mobile"
                    value={form.mobile}
                    error={Boolean(editErrors.mobile)}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  />
                </FormField>
                <FormField label="Source" htmlFor="edit-source">
                  <Input
                    id="edit-source"
                    value={form.source}
                    onChange={(e) => setForm({ ...form, source: e.target.value })}
                  />
                </FormField>
                <FormField label="Street Address" htmlFor="edit-address" className="sm:col-span-2">
                  <Input
                    id="edit-address"
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                </FormField>
                <FormField label="City" htmlFor="edit-city">
                  <Input
                    id="edit-city"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                  />
                </FormField>
                <FormField label="Country" htmlFor="edit-country">
                  <Input
                    id="edit-country"
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    placeholder="India"
                  />
                </FormField>
                <FormField label="State" htmlFor="edit-state">
                  <Input
                    id="edit-state"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                  />
                </FormField>
                <FormField label="Zip Code" htmlFor="edit-zip">
                  <Input
                    id="edit-zip"
                    value={form.zipCode}
                    onChange={(e) => setForm({ ...form, zipCode: e.target.value })}
                  />
                </FormField>
                <FormField label="Notes / Reason" htmlFor="edit-reason" className="sm:col-span-2">
                  <Textarea
                    id="edit-reason"
                    rows={2}
                    value={form.reason}
                    onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  />
                </FormField>
              </FormSection>

              <DynamicLeadFields
                config={effectiveDynamicConfig}
                subcategory={editSubcategory}
                onSubcategoryChange={setEditSubcategory}
                values={editCustomValues}
                onChange={(key, value) => {
                  setEditCustomValues((prev) => ({ ...prev, [key]: value }));
                  if (editErrors[key]) setEditErrors((prev) => ({ ...prev, [key]: '' }));
                }}
                errors={editErrors}
                idPrefix="edit-dyn"
              />

              {(effectiveDynamicConfig?.categoryId === 'banking-finance' ||
                form.existingLoans.length > 0 ||
                Boolean(form.bankName || form.accountNumber || form.ifsc)) && (
                <FormSection title="Banking & Existing Loans">
                  <div className="sm:col-span-2 space-y-2">
                    <span className="text-sm font-medium text-foreground">Existing Loans</span>
                    {form.existingLoans.map((loan, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-2 text-sm">
                        <span>
                          {loan.bank || 'Unknown'} — ₹{loan.amount} (EMI: {loan.emi || '-'})
                        </span>
                        <IconButton
                          aria-label="Remove existing loan"
                          size="sm"
                          className="text-destructive"
                          onClick={() => {
                            const next = [...form.existingLoans];
                            next.splice(idx, 1);
                            setForm({ ...form, existingLoans: next });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </IconButton>
                      </div>
                    ))}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <Input
                        placeholder="Bank Name"
                        value={newLoan.bank}
                        onChange={(e) => setNewLoan({ ...newLoan, bank: e.target.value })}
                      />
                      <Input
                        placeholder="Amount"
                        value={newLoan.amount}
                        onChange={(e) => setNewLoan({ ...newLoan, amount: e.target.value })}
                      />
                      <Input
                        placeholder="EMI"
                        value={newLoan.emi}
                        onChange={(e) => setNewLoan({ ...newLoan, emi: e.target.value })}
                      />
                      <Button
                        variant="outline"
                        onClick={() => {
                          if (newLoan.bank && newLoan.amount) {
                            setForm({ ...form, existingLoans: [...form.existingLoans, newLoan] });
                            setNewLoan({ bank: '', amount: '', emi: '' });
                          }
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        Add
                      </Button>
                    </div>
                  </div>
                  <FormField label="Bank Name" htmlFor="edit-bankName">
                    <Input
                      id="edit-bankName"
                      value={form.bankName}
                      onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Account Holder" htmlFor="edit-accHolder">
                    <Input
                      id="edit-accHolder"
                      value={form.accountHolder}
                      onChange={(e) => setForm({ ...form, accountHolder: e.target.value })}
                    />
                  </FormField>
                  <FormField label="Account Number" htmlFor="edit-accNumber">
                    <Input
                      id="edit-accNumber"
                      value={form.accountNumber}
                      onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
                    />
                  </FormField>
                  <FormField label="IFSC Code" htmlFor="edit-ifsc">
                    <Input
                      id="edit-ifsc"
                      value={form.ifsc}
                      onChange={(e) => setForm({ ...form, ifsc: e.target.value })}
                    />
                  </FormField>
                </FormSection>
              )}

              <FormActions>
                <Button
                  variant="outline"
                  onClick={() => setActiveTab(hideDetailsTab ? 'update' : 'details')}
                  disabled={submitting}
                >
                  Cancel
                </Button>
                <Button onClick={() => void handleSaveEdit()} loading={submitting}>
                  Save Changes
                </Button>
              </FormActions>
            </TabsContent>
          </Tabs>
        </div>
      </DrawerContent>
    </Drawer>
  );
};
