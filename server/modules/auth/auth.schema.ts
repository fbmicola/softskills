import { z } from "zod";

export const localCredentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type LocalCredentialsInput = z.infer<typeof localCredentialsSchema>;
