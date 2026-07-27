import { HttpError } from '../../lib/errors';
import { Organization } from '../../models/organization.model';
import type { ConversationalInput, ProtectionInput, UpdateSettingsInput } from './settings.schemas';

function view(org: InstanceType<typeof Organization>) {
  return {
    id: org.id,
    name: org.name,
    plan: org.plan,
    about: org.about,
    website: org.website,
    industry: org.industry,
    timezone: org.timezone,
    notifyNewConversation: org.notifyNewConversation,
    notifyCampaignComplete: org.notifyCampaignComplete,
  };
}

async function orgOrThrow(orgId: string) {
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');
  return org;
}

// Phase 11 — Conversational Components
export async function getConversational(orgId: string) {
  const org = await orgOrThrow(orgId);
  return { iceBreakers: org.iceBreakers, commands: org.commands, greeting: org.greeting };
}
export async function updateConversational(orgId: string, input: ConversationalInput) {
  const org = await orgOrThrow(orgId);
  if (input.iceBreakers !== undefined) org.set('iceBreakers', input.iceBreakers);
  if (input.commands !== undefined) org.set('commands', input.commands);
  if (input.greeting !== undefined) org.greeting = input.greeting;
  await org.save();
  return { iceBreakers: org.iceBreakers, commands: org.commands, greeting: org.greeting };
}

// Phase 11 — Protection Mode
export async function getProtection(orgId: string) {
  const org = await orgOrThrow(orgId);
  return org.protection;
}
export async function updateProtection(orgId: string, input: ProtectionInput) {
  const org = await orgOrThrow(orgId);
  org.set('protection', { ...org.protection, ...input });
  await org.save();
  return org.protection;
}

export async function getSettings(orgId: string) {
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');
  return view(org);
}

export async function updateSettings(orgId: string, input: UpdateSettingsInput) {
  const org = await Organization.findById(orgId);
  if (!org) throw new HttpError(404, 'Organization not found');

  if (input.name !== undefined) org.name = input.name;
  if (input.about !== undefined) org.about = input.about;
  if (input.website !== undefined) org.website = input.website;
  if (input.industry !== undefined) org.industry = input.industry;
  if (input.timezone !== undefined) org.timezone = input.timezone;
  if (input.notifyNewConversation !== undefined) org.notifyNewConversation = input.notifyNewConversation;
  if (input.notifyCampaignComplete !== undefined) org.notifyCampaignComplete = input.notifyCampaignComplete;
  await org.save();
  return view(org);
}
