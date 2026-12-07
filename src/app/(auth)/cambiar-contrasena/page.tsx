import type { Metadata } from "next";
import Image from "next/image";

import logotipo from "@/assets/logotipo.png";
import { ChangePasswordForm } from "@/features/auth/change-password-form";

export const metadata: Metadata = {
  title: "Nueva contraseña · Malva Odontología",
};

export default function ChangePasswordPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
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
            <h1 className="text-xl font-semibold">Elegí tu nueva contraseña</h1>
            <p className="text-sm text-primary-foreground/80">
              Ingresaste con una contraseña temporal. Reemplazala por una propia
              para continuar.
            </p>
          </div>
          <ChangePasswordForm />
        </section>
      </div>
    </main>
  );
}
