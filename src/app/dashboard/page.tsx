// src/app/dashboard/page.tsx
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, MapPin, PawPrint, Plus } from "lucide-react";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveReport } from "@/lib/report-actions";
import { cn } from "@/lib/utils";
import { SPECIES_LABEL } from "@/lib/report-labels";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import ResolveButton from "@/components/ResolveButton";
//import { ShareCardButton } from "@/components/ShareCardButton";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import LogoutButton from "@/components/LogoutButton";
import { ShareFlyerButton } from "@/components/ShareFlyerButton";

const PAGE_SIZE = 12;

const IMAGE_SIZES = "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw";

const dateFormatter = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Argentina/Buenos_Aires",
});

/* ───────────── Imágenes: transformaciones de Cloudinary ───────────── */

const UPLOAD_SEGMENT = "/upload/";

function withTransform(url: string, transform: string): string {
  const i = url.indexOf(UPLOAD_SEGMENT);
  if (i === -1) return url; // URL que no es de Cloudinary: se usa tal cual
  const at = i + UPLOAD_SEGMENT.length;
  return `${url.slice(0, at)}${transform}/${url.slice(at)}`;
}

// Foto completa, sin recorte: el animal se ve entero siempre
function fitImageUrl(url: string): string {
  return withTransform(url, "c_fit,w_900,f_auto,q_auto");
}

// Miniatura desenfocada para el fondo (~1-2 KB)
function blurImageUrl(url: string): string {
  return withTransform(url, "c_fill,w_40,h_50,e_blur:600,q_auto,f_auto");
}

async function resolveReportForm(formData: FormData): Promise<void> {
  "use server";
  const reportId = formData.get("reportId");
  if (typeof reportId !== "string") return;
  await resolveReport(reportId);
}

/* ───────────── Consultas ───────────── */

// Un solo select para las dos secciones. Nunca realLat/realLng ni el email del autor.
// userId es opcional: sin sesión, "others" trae todos los reportes activos.
function fetchReports(
  scope: "mine" | "others",
  userId: string | undefined,
  skip: number,
  take: number,
) {
  return prisma.report.findMany({
    where:
      scope === "mine"
        ? { status: "ACTIVE", userId }
        : {
            status: "ACTIVE",
            ...(userId ? { userId: { not: userId } } : {}),
          },
    // `id` desempata para que el orden sea estable entre páginas
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip,
    take,
    select: {
      id: true,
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
}

type ReportItem = Awaited<ReturnType<typeof fetchReports>>[number];

type SearchParams = Promise<{ page?: string }>;

/* ───────────── Página: shell estático ───────────── */

export default function DashboardPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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
          <Reports searchParams={searchParams} />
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

async function Reports({ searchParams }: { searchParams: SearchParams }) {
  const session = await auth();
  const userId = session?.user?.id;

  const { page: pageParam } = await searchParams;

  // Con sesión: la paginación cuenta solo los reportes de otras personas.
  // Sin sesión: cuenta todos los activos, porque no hay sección "míos".
  const total = await prisma.report.count({
    where: {
      status: "ACTIVE",
      ...(userId ? { userId: { not: userId } } : {}),
    },
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const requested = Number.parseInt(pageParam ?? "1", 10);
  const page = Number.isNaN(requested)
    ? 1
    : Math.min(Math.max(requested, 1), totalPages);

  const [mine, others] = await Promise.all([
    // Mis reportes: solo con sesión y en la página 1. El take es una red de
    // seguridad por si alguien tiene datos anteriores al tope por usuario
    page === 1 && userId
      ? fetchReports("mine", userId, 0, 50)
      : Promise.resolve([] as ReportItem[]),
    fetchReports("others", userId, (page - 1) * PAGE_SIZE, PAGE_SIZE),
  ]);

  if (mine.length === 0 && total === 0) {
    return (
      <Card className="border-dashed py-12 text-center">
        <CardContent>
          <PawPrint className="mx-auto mb-4 h-12 w-12 text-gray-300" />
          <h3 className="mb-2 text-lg font-semibold text-gray-700">
            No hay reportes activos aún
          </h3>
          {userId ? (
            <>
              <p className="mb-6 text-gray-500">
                Sé el primero en reportar una mascota perdida o encontrada.
              </p>
              <Link href="/dashboard/new-report" className={buttonVariants()}>
                Crear primer reporte
              </Link>
            </>
          ) : (
            <>
              <p className="mb-6 text-gray-500">
                Creá una cuenta para reportar una mascota perdida o encontrada.
              </p>
              <Link href="/register" className={buttonVariants()}>
                Crear cuenta
              </Link>
            </>
          )}
        </CardContent>
      </Card>
    );
  }

  const from = (page - 1) * PAGE_SIZE + 1;
  const to = from + others.length - 1;

  return (
    <div className="space-y-10">
      {!userId && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
          <span>
            Estás viendo los reportes públicos. Iniciá sesión para crear y
            resolver reportes.
          </span>
          <Link
            href="/login"
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "border-indigo-300 bg-white",
            )}
          >
            Iniciar sesión
          </Link>
        </div>
      )}

      {mine.length > 0 && (
        <section aria-labelledby="mis-reportes">
          <div className="mb-4 flex items-center gap-3">
            <h2
              id="mis-reportes"
              className="text-lg font-semibold text-gray-900"
            >
              Mis reportes
            </h2>
            <Badge variant="secondary">{mine.length}</Badge>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {mine.map((report) => (
              <ReportCard key={report.id} report={report} isOwner />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="comunidad">
        <h2 id="comunidad" className="mb-1 text-lg font-semibold text-gray-900">
          {userId ? "Reportes de la comunidad" : "Reportes de la comunidad"}
        </h2>

        {total === 0 ? (
          <p className="text-sm text-gray-600">
            Todavía no hay reportes de otras personas.
          </p>
        ) : (
          <>
            <p className="mb-4 text-sm text-gray-600">
              Mostrando {from}–{to} de {total}{" "}
              {total === 1 ? "reporte" : "reportes"}
            </p>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {others.map((report) => (
                <ReportCard key={report.id} report={report} isOwner={false} />
              ))}
            </div>
            <Pagination page={page} totalPages={totalPages} />
          </>
        )}
      </section>
    </div>
  );
}

/* ───────────── Tarjeta ───────────── */

function ReportCard({
  report,
  isOwner,
}: {
  report: ReportItem;
  isOwner: boolean;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-lg",
        isOwner && "border-indigo-300",
      )}
    >
      <div className="relative aspect-4/5 w-full overflow-hidden bg-muted">
        {/* Fondo: la misma foto desenfocada, sin barras grises */}
        <Image
          src={blurImageUrl(report.imageUrl)}
          alt={`Mascota ${report.petName ?? "sin nombre"}`}
          aria-hidden
          fill
          sizes={IMAGE_SIZES}
          className="pointer-events-none scale-110 object-cover opacity-70 blur-2xl select-none"
        />

        {/* Foto completa: nunca se recorta el animal */}
        <Image
          src={fitImageUrl(report.imageUrl)}
          alt={`Mascota ${report.petName ?? "sin nombre"}`}
          fill
          sizes={IMAGE_SIZES}
          className="object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]"
        />

        {/* Scrim superior: el Badge se lee sobre cualquier foto */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-black/30 to-transparent" />

        {/* Borde interno sutil */}
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5" />

        <Badge
          className={cn(
            "absolute right-3 top-3 shadow-md",
            report.type === "LOST"
              ? "bg-red-500 hover:bg-red-600"
              : "bg-green-500 hover:bg-green-600",
          )}
        >
          {report.type === "LOST" ? "PERDIDA" : "ENCONTRADA"}
        </Badge>
      </div>

      <CardHeader className="pb-2">
        <CardTitle className="text-lg">
          {report.petName ?? "Sin nombre"}
          <span className="ml-2 text-sm font-normal text-gray-500">
            ({SPECIES_LABEL[report.species] ?? "Otro"})
          </span>
        </CardTitle>
        <CardDescription className="flex items-center gap-1 text-xs">
          <Calendar className="h-3 w-3" />
          {dateFormatter.format(report.createdAt)}
        </CardDescription>
      </CardHeader>

      <CardContent className="grow space-y-3">
        <p className="line-clamp-3 text-sm text-gray-700">
          {report.description}
        </p>

        {report.locationRef && (
          <div className="flex items-start gap-2 rounded-md bg-blue-50 p-2 text-sm text-blue-800">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <div>
              <p className="font-medium">Zona de referencia:</p>
              <p className="text-xs text-blue-700">{report.locationRef}</p>
            </div>
          </div>
        )}

        <div className="text-sm">
          <span className="font-medium text-gray-700">Contacto:</span>{" "}
          <span className="break-all text-indigo-600">
            {report.contactInfo}
          </span>
        </div>
      </CardContent>

      <CardFooter className="flex flex-col gap-2 border-t bg-gray-50/50 pt-3">
        {!isOwner && (
          <p className="mb-1 w-full text-center text-xs text-gray-500">
            Reportado por: {report.user.name ?? "Usuario"}
          </p>
        )}

        <div className="flex w-full items-center gap-2">
          <Link
            href={`/dashboard/report/${report.id}`}
            className={cn(
              buttonVariants({ variant: "outline", size: "sm" }),
              "flex-1",
            )}
          >
            <MapPin className="mr-2 h-4 w-4" />
            Ver en Mapa
          </Link>

          {isOwner ? (
            <form action={resolveReportForm} className="flex-1">
              <input type="hidden" name="reportId" value={report.id} />
              <ResolveButton />
            </form>
          ) : (
            <ContactButton contactInfo={report.contactInfo} />
          )}

          <ShareFlyerButton
            reportId={report.id}
            imageUrl={report.imageUrl}
            petName={report.petName ?? "Mascota"}
            type={report.type}
            locationRef={report.locationRef}
          />
        </div>
      </CardFooter>
    </Card>
  );
}

/* ───────────── Auxiliares ───────────── */

// Arma un link de contacto a partir de texto libre. Devuelve null si no puede.
function contactHref(raw: string): string | null {
  const email = raw.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  if (email) return `mailto:${email[0].replace(/[.,;:)]+$/, "")}`;

  let digits = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 8 || digits.length > 15) return null;

  if (digits.startsWith("54")) {
    // +54 sin el 9 de móvil: WhatsApp lo necesita
    if (!digits.startsWith("549") && digits.length === 12) {
      digits = `549${digits.slice(2)}`;
    }
  } else {
    // Formato local "área + 15 + número" (12 dígitos): el 15 sobra
    if (digits.length === 12) {
      for (const areaLen of [2, 3, 4]) {
        if (digits.slice(areaLen, areaLen + 2) === "15") {
          digits = digits.slice(0, areaLen) + digits.slice(areaLen + 2);
          break;
        }
      }
    }
    digits = `549${digits}`; // Argentina, móvil
  }

  return `https://wa.me/${digits}`;
}

function ContactButton({ contactInfo }: { contactInfo: string }) {
  const href = contactHref(contactInfo);
  if (!href) return null; // el contacto sigue visible como texto en la tarjeta

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        buttonVariants({ variant: "secondary", size: "sm" }),
        "flex-1 justify-center",
      )}
    >
      Contactar
    </a>
  );
}

function Pagination({
  page,
  totalPages,
}: {
  page: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const href = (p: number) => (p === 1 ? "/dashboard" : `/dashboard?page=${p}`);
  const base = buttonVariants({ variant: "outline", size: "sm" });
  const disabled = cn(base, "pointer-events-none opacity-50");

  return (
    <nav
      aria-label="Paginación"
      className="mt-8 flex items-center justify-center gap-4"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={base}>
          ← Anterior
        </Link>
      ) : (
        <span aria-disabled="true" className={disabled}>
          ← Anterior
        </span>
      )}

      <span className="text-sm text-gray-600">
        Página {page} de {totalPages}
      </span>

      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next" className={base}>
          Siguiente →
        </Link>
      ) : (
        <span aria-disabled="true" className={disabled}>
          Siguiente →
        </span>
      )}
    </nav>
  );
}

function ReportsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-168 animate-pulse rounded-xl bg-white/70" />
      ))}
    </div>
  );
}

// Si alguna vez se quiere volver a usar ShareCardButton, este es el código que estaba en el footer
// arriba de ShareFlyerButton. Se comenta para no perderlo.
/* <ShareCardButton
            reportId={report.id}
            imageUrl={report.imageUrl}
            petName={report.petName ?? "Mascota"}
            type={report.type}
            locationRef={report.locationRef}
          /> */
