// src/lib/push-actions.ts
"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function subscribePush(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}) {
  if (
    typeof input?.endpoint !== "string" ||
    !input.endpoint.startsWith("https://") ||
    typeof input.keys?.p256dh !== "string" ||
    typeof input.keys?.auth !== "string"
  ) {
    return { error: "Suscripción inválida" };
  }
  const session = await auth();
  await prisma.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: {
      endpoint: input.endpoint,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userId: session?.user?.id ?? null,
    },
    update: {
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      userId: session?.user?.id ?? null,
    },
  });
  return { ok: true };
}

export async function unsubscribePush(endpoint: string) {
  if (typeof endpoint !== "string" || endpoint.length === 0) {
    return { error: "Endpoint inválido" };
  }
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
  return { ok: true };
}
