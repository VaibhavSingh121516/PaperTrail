import { z } from "zod";

export const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });
