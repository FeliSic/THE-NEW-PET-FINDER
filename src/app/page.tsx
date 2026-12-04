// src/app/page.tsx
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PawPrint, MapPin } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-linear-to-br from-blue-50 to-indigo-100 p-4">
      <div className="text-center max-w-2xl">
        <div className="flex justify-center mb-6">
          <div className="bg-indigo-600 p-4 rounded-full shadow-lg">
            <PawPrint className="h-12 w-12 text-white" />
          </div>
        </div>
        <h1 className="text-5xl font-bold mb-4 text-gray-900">Pet Finder</h1>
        <p className="text-xl text-gray-600 mb-8">
          Ayudá a reunir mascotas con sus familias en 9 de Julio y la región
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link href="/dashboard">
            <Button
              size="lg"
              className="gap-2 bg-indigo-600 hover:bg-indigo-700"
            >
              <MapPin className="h-5 w-5" />
              Ver reportes
            </Button>
          </Link>

          <Link href="/login">
            <Button
              size="lg"
              variant="outline"
              className="bg-white hover:bg-gray-100"
            >
              Iniciar sesión
            </Button>
          </Link>

          <Link href="/register">
            <Button size="lg" variant="secondary">
              Crear cuenta
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
