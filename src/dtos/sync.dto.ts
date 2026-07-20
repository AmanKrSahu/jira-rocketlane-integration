import { z } from 'zod';

export const TriggerSyncSchema = z.object({
  releaseKey: z
    .string({ error: 'releaseKey is required' })
    .min(1, 'releaseKey cannot be empty'),
  initiativeKey: z
    .string({ error: 'initiativeKey is required' })
    .min(1, 'initiativeKey cannot be empty')
    .refine((key) => /^[A-Z]+-\d+$/.test(key), {
      message: 'initiativeKey must be a valid Jira issue key (e.g. PROJ-10)',
    }),
});

export type TriggerSyncDto = z.infer<typeof TriggerSyncSchema>;

export interface SyncResponseDto {
  success: boolean;
  projectCreated: boolean;
  phasesCreated: number;
  tasksCreated: number;
}

export interface SyncStatusResponseDto {
  releaseKey: string;
  rocketlaneProjectId: string;
  initiativeKey: string | null;
  partnerName: string | null;
  status: string;
}

export interface ErrorResponseDto {
  success: false;
  errorCode: string;
  message: string;
}
