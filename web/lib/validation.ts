import { z } from "zod";

export const PairingCreateSchema = z.object({});

export const DeviceUpdateSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  labels: z.array(z.string().trim().min(1).max(30)).max(20).optional()
}).refine((value) => value.name !== undefined || value.labels !== undefined, {
  message: "Provide a name or labels."
});

export const PairingConsumeSchema = z.object({
  pairingToken: z.string().regex(/^[A-Za-z0-9_-]{43,86}$/),
  displayId: z.string().trim().regex(/^CD-[A-Z0-9]{4}$/).optional()
});

export const DeviceIdSchema = z.string().uuid();
