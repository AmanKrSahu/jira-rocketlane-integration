import { z } from 'zod';

export const AddInitiativeSchema = z.object({
  initiativeKey: z
    .string({ error: 'initiativeKey is required' })
    .min(1, 'initiativeKey cannot be empty')
    .refine((key) => /^[A-Z]+-\d+$/.test(key), {
      message: 'initiativeKey must be a valid Jira issue key (e.g. PROJ-10)',
    }),
  partnerName: z
    .string({ error: 'partnerName is required' })
    .min(1, 'partnerName cannot be empty'),
});

export type AddInitiativeDto = z.infer<typeof AddInitiativeSchema>;
