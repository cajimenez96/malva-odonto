import type { Metadata } from "next";
import Image from "next/image";

import logotipo from "@/assets/logotipo.png";
import { LoginForm } from "@/features/auth/login-form";

export const metadata: Metadata = { title: "Ingresar · Malva Odontología" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      {/* One row, two columns: brand on white, form on the primary color. Stacks on mobile. */}
      <div className="grid w-full max-w-3xl overflow-hidden rounded-2xl border shadow-lg md:grid-cols-2">
        <section className="flex items-center justify-center bg-white p-8 md:p-12">
          <Image
            src={logotipo}
            alt="Malva — Salud odontológica integral"
            priority
            sizes="(min-width: 768px) 256px, 176px"
            className="h-auto w-44 md:w-64"
          />
        </section>
        <section className="flex flex-col justify-center gap-6 bg-primary p-8 text-primary-foreground md:p-10">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold">Malva Odontología</h1>
            <p className="text-sm text-primary-foreground/80">
              Ingresá con tu cuenta para continuar.
            </p>
          </div>
          <LoginForm />
        </section>
      </div>
    </main>
  );
}
