// src/app/dashboard/page.tsx
import { Suspense } from "react";
import Link from "next/link";
import { PawPrint, Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveReport } from "@/lib/report-actions";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import LogoutButton from "@/components/LogoutButton";
import { ReportsBrowser, type BrowserReport } from "@/components/ReportBrowser";
import { NotifyToggle } from "@/components/NotifyToggle";

/* ───────────── Acción de servidor (se pasa al browser como prop) ───────────── */

async function resolveReportForm(formData: FormData): Promise<void> {
  "use server";
  const reportId = formData.get("reportId");
  if (typeof reportId !== "string") return;
  await resolveReport(reportId);
}

/* ───────────── Página: shell estático ───────────── */

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-linear-to-br from-blue-50 to-indigo-100">
      <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2">
            <PawPrint className="h-6 w-6 text-indigo-600" />
            <span className="hidden text-xl font-bold sm:inline">
              Pet Finder
            </span>
          </Link>

          <Suspense
            fallback={<span className="hidden h-5 w-28 sm:inline-block" />}
          >
            <HeaderActions />
          </Suspense>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-bold text-gray-900">
          Reportes Activos en 9 de Julio
        </h1>

        <Suspense fallback={<ReportsSkeleton />}>
          <Reports />
        </Suspense>
      </main>
    </div>
  );
}

/* ───────────── Partes dinámicas (dentro de Suspense) ───────────── */

async function HeaderActions() {
  const session = await auth();

  if (!session?.user) {
    return (
      <div className="flex items-center gap-2">
        <NotifyToggle />
        <Link href="/register" className={cn(buttonVariants({ size: "sm" }))}>
          Crear cuenta
        </Link>
      </div>
    );
  }

  const name = session.user.name ?? session.user.email;
  return (
    <div className="flex items-center gap-4">
      <span className="hidden text-sm text-gray-600 sm:inline">
        Hola, {name}
      </span>
      <NotifyToggle />
      <Link
        href="/dashboard/new-report"
        className={cn(buttonVariants({ size: "sm" }), "gap-2")}
      >
        <Plus className="h-4 w-4" />
        <span className="hidden sm:inline">Nuevo Reporte</span>
      </Link>
      <LogoutButton />
    </div>
  );
}

async function Reports() {
  const session = await auth();
  const userId = session?.user?.id;

  // Un solo fetch de activos: el filtrado por tipo y la paginación viven en
  // el cliente (ReportsBrowser) para que el filtro sobreviva al pasar de
  // página sin reload y se normalice solo con un reload de la página.
  // Nunca realLat/realLng ni el email del autor.
  const reports = await prisma.report.findMany({
    where: { status: "ACTIVE" },
    // `id` desempata para que el orden sea estable entre páginas
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      userId: true,
      type: true,
      species: true,
      petName: true,
      description: true,
      imageUrl: true,
      locationRef: true,
      contactInfo: true,
      reward: true,
      rewardAmount: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });

  return (
    <ReportsBrowser
      reports={reports as BrowserReport[]}
      userId={userId}
      resolveAction={resolveReportForm}
    />
  );
}

/* ───────────── Skeleton ───────────── */

function ReportsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-168 animate-pulse rounded-xl bg-white/70" />
      ))}
    </div>
  );
}
