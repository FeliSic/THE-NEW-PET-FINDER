// src/components/ReportsBrowser.tsx
"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Calendar, MapPin, PawPrint } from "lucide-react";
import { cn } from "@/lib/utils";
import { SPECIES_LABEL } from "@/lib/report-labels";
import { REPORT_TYPES, typeMeta, type ReportType } from "@/lib/report-type";
import { fitImageUrl, blurImageUrl } from "@/lib/cloudinary-url";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ReportTypeBadge } from "@/components/ReportTypeBadge";
import ResolveButton from "@/components/ResolveButton";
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

export interface BrowserReport {
  id: string;
  userId: string;
  type: string;
  species: string;
  petName: string | null;
  description: string;
  imageUrl: string;
  locationRef: string | null;
  contactInfo: string;
  createdAt: Date;
  user: { name: string | null };
}

type Filter = ReportType | "ALL";

export function ReportsBrowser({
  reports,
  userId,
  resolveAction,
}: {
  reports: BrowserReport[];
  userId?: string;
  resolveAction: (formData: FormData) => Promise<void>;
}) {
  // Estado de cliente: sobrevive a la paginación (sin reload) y se
  // normaliza solo con un reload de la página, como se pidió.
  const [filter, setFilter] = useState<Filter>("ALL");
  const [page, setPage] = useState(1);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = {
      ALL: reports.length,
      LOST: 0,
      FOUND: 0,
      TRANSIT: 0,
      ADOPTION: 0,
    };
    for (const r of reports)
      c[r.type as ReportType] = (c[r.type as ReportType] ?? 0) + 1;
    return c;
  }, [reports]);

  const filtered = useMemo(
    () =>
      filter === "ALL" ? reports : reports.filter((r) => r.type === filter),
    [reports, filter],
  );

  const mine = useMemo(
    () => (userId ? filtered.filter((r) => r.userId === userId) : []),
    [filtered, userId],
  );
  const others = useMemo(
    () => (userId ? filtered.filter((r) => r.userId !== userId) : filtered),
    [filtered, userId],
  );

  const totalPages = Math.max(1, Math.ceil(others.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = others.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const from = (safePage - 1) * PAGE_SIZE + 1;
  const to = from + pageItems.length - 1;

  const pick = (f: Filter) => {
    setFilter(f);
    setPage(1);
  };

  if (reports.length === 0) {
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

  return (
    <div className="space-y-8">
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

      {/* Filtro por tipo: se mantiene al paginar, se quita con "Todos" */}
      <div
        role="group"
        aria-label="Filtrar reportes por tipo"
        className="flex flex-wrap items-center gap-2"
      >
        <FilterChip
          active={filter === "ALL"}
          onClick={() => pick("ALL")}
          label="Todos"
          count={counts.ALL}
          dot="bg-indigo-500"
        />
        {REPORT_TYPES.map((t) => (
          <FilterChip
            key={t}
            active={filter === t}
            onClick={() => pick(t)}
            label={typeMeta(t).label}
            count={counts[t]}
            dot={typeMeta(t).dot}
          />
        ))}
        {filter !== "ALL" && (
          <button
            type="button"
            onClick={() => pick("ALL")}
            className="ml-1 text-xs font-medium text-indigo-600 underline-offset-2 hover:underline"
          >
            Quitar filtros
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card className="border-dashed py-10 text-center">
          <CardContent>
            <PawPrint className="mx-auto mb-3 h-10 w-10 text-gray-300" />
            <p className="mb-4 text-gray-600">
              No hay reportes activos de tipo{" "}
              <span className="font-semibold">{typeMeta(filter).label}</span>.
            </p>
            <button
              type="button"
              onClick={() => pick("ALL")}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Quitar filtros y ver todos
            </button>
          </CardContent>
        </Card>
      ) : (
        <>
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
                  <ReportCard
                    key={report.id}
                    report={report}
                    isOwner
                    resolveAction={resolveAction}
                  />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="comunidad">
            <h2
              id="comunidad"
              className="mb-1 text-lg font-semibold text-gray-900"
            >
              Reportes de la comunidad
            </h2>
            {others.length === 0 ? (
              <p className="text-sm text-gray-600">
                Todavía no hay reportes de otras personas
                {filter !== "ALL" ? " de este tipo" : ""}.
              </p>
            ) : (
              <>
                <p className="mb-4 text-sm text-gray-600">
                  Mostrando {from}–{to} de {others.length}{" "}
                  {others.length === 1 ? "reporte" : "reportes"}
                  {filter !== "ALL" && (
                    <span className="ml-1 text-indigo-600">
                      · filtro: {typeMeta(filter).label}
                    </span>
                  )}
                </p>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {pageItems.map((report) => (
                    <ReportCard
                      key={report.id}
                      report={report}
                      isOwner={false}
                      resolveAction={resolveAction}
                    />
                  ))}
                </div>

                {totalPages > 1 && (
                  <nav
                    aria-label="Paginación"
                    className="mt-8 flex items-center justify-center gap-4"
                  >
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage(safePage - 1)}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        safePage <= 1 && "pointer-events-none opacity-50",
                      )}
                    >
                      ← Anterior
                    </button>
                    <span className="text-sm text-gray-600">
                      Página {safePage} de {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage(safePage + 1)}
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        safePage >= totalPages &&
                          "pointer-events-none opacity-50",
                      )}
                    >
                      Siguiente →
                    </button>
                  </nav>
                )}
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
  dot,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  dot: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        active
          ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
          : "border-gray-200 bg-white/80 text-gray-700 hover:border-indigo-300 hover:bg-white",
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", dot)} />
      {label}
      <span
        className={cn(
          "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
          active ? "bg-white/20 text-white" : "bg-gray-100 text-gray-600",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function ReportCard({
  report,
  isOwner,
  resolveAction,
}: {
  report: BrowserReport;
  isOwner: boolean;
  resolveAction: (formData: FormData) => Promise<void>;
}) {
  return (
    <Card
      className={cn(
        "flex flex-col overflow-hidden transition-shadow duration-200 hover:shadow-lg",
        isOwner && "border-indigo-300",
      )}
    >
      <div className="relative aspect-4/5 w-full overflow-hidden bg-muted">
        <Image
          src={blurImageUrl(report.imageUrl)}
          alt={`Mascota ${report.petName ?? "sin nombre"}`}
          aria-hidden
          fill
          sizes={IMAGE_SIZES}
          className="pointer-events-none scale-110 object-cover opacity-70 blur-2xl select-none"
        />
        <Image
          src={fitImageUrl(report.imageUrl)}
          alt={`Mascota ${report.petName ?? "sin nombre"}`}
          fill
          sizes={IMAGE_SIZES}
          className="object-contain drop-shadow-[0_2px_12px_rgba(0,0,0,0.35)]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-linear-to-b from-black/30 to-transparent" />
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5" />
        <ReportTypeBadge
          type={report.type}
          className="absolute right-3 top-3"
        />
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
            <form action={resolveAction} className="flex-1">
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
            type={report.type as ReportType}
            locationRef={report.locationRef}
          />
        </div>
      </CardFooter>
    </Card>
  );
}

function contactHref(raw: string): string | null {
  const email = raw.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
  if (email) return `mailto:${email[0].replace(/[.,;:)]+$/, "")}`;

  let digits = raw.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length < 8 || digits.length > 15) return null;

  if (digits.startsWith("54")) {
    if (!digits.startsWith("549") && digits.length === 12) {
      digits = `549${digits.slice(2)}`;
    }
  } else {
    if (digits.length === 12) {
      for (const areaLen of [2, 3, 4]) {
        if (digits.slice(areaLen, areaLen + 2) === "15") {
          digits = digits.slice(0, areaLen) + digits.slice(areaLen + 2);
          break;
        }
      }
    }
    digits = `549${digits}`;
  }

  return `https://wa.me/${digits}`;
}

function ContactButton({ contactInfo }: { contactInfo: string }) {
  const href = contactHref(contactInfo);
  if (!href) return null;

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
